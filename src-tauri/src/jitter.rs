//! Safety buffer between the webview (which delivers audio in bursts) and the ASIO callback
//! (which needs samples at an exact pace). Std-only so it can be unit-tested on any platform.
use std::collections::VecDeque;

#[derive(Default)]
pub struct Jitter {
    q: VecDeque<f32>,
    /// Samples that must be queued before playback (re)starts.
    target: usize,
    /// Above this the queue is trimmed back to `target`, so delay never creeps up.
    cap: usize,
    primed: bool,
    pub underruns: u64,
}

impl Jitter {
    /// `target_ms` of safety buffer for `channels` interleaved channels at `rate` Hz.
    pub fn configure(&mut self, target_ms: u32, channels: u16, rate: u32) {
        let per_ms = channels as usize * rate as usize / 1000;
        self.target = per_ms * target_ms as usize;
        self.cap = self.target + per_ms * 120;
    }

    pub fn reset(&mut self) {
        self.q.clear();
        self.primed = false;
        self.underruns = 0;
    }

    pub fn queued(&self) -> usize { self.q.len() }

    pub fn push(&mut self, samples: impl Iterator<Item = f32>) {
        self.q.extend(samples);
        if self.cap > 0 && self.q.len() > self.cap {
            let extra = self.q.len() - self.target;
            self.q.drain(..extra);
        }
    }

    /// Hand out `n` samples. Silence until the buffer is filled to target; running dry counts
    /// as one dropout and waits for the buffer to refill instead of crackling on every block.
    pub fn fill(&mut self, n: usize, mut put: impl FnMut(usize, f32)) {
        if !self.primed && self.q.len() >= self.target.max(n) { self.primed = true; }
        if self.primed && self.q.len() < n { self.primed = false; self.underruns += 1; }
        for i in 0..n {
            let v = if self.primed { self.q.pop_front().unwrap_or(0.0) } else { 0.0 };
            put(i, v);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn take(j: &mut Jitter, n: usize) -> Vec<f32> {
        let mut out = vec![9.0; n];
        j.fill(n, |i, v| out[i] = v);
        out
    }

    #[test]
    fn stays_silent_until_the_safety_buffer_is_full() {
        let mut j = Jitter::default();
        j.configure(40, 2, 48000); // 3840 samples
        j.push(std::iter::repeat(1.0).take(3000));
        assert_eq!(take(&mut j, 256), vec![0.0; 256]);
        assert_eq!(j.underruns, 0);
        j.push(std::iter::repeat(1.0).take(1000));
        assert_eq!(take(&mut j, 256), vec![1.0; 256]);
    }

    #[test]
    fn running_dry_is_one_dropout_and_refills_before_resuming() {
        let mut j = Jitter::default();
        j.configure(10, 2, 48000); // 960 samples
        j.push(std::iter::repeat(1.0).take(960));
        assert_eq!(take(&mut j, 900), vec![1.0; 900]);
        assert_eq!(take(&mut j, 900), vec![0.0; 900]); // only 60 left
        assert_eq!(take(&mut j, 900), vec![0.0; 900]);
        assert_eq!(j.underruns, 1);
        j.push(std::iter::repeat(2.0).take(900));
        let out = take(&mut j, 900);
        assert_eq!(out[0], 1.0); // the 60 leftover samples are not lost
        assert_eq!(out[899], 2.0);
    }

    #[test]
    fn a_fast_sender_never_adds_more_than_the_allowed_delay() {
        let mut j = Jitter::default();
        j.configure(40, 2, 48000);
        j.push(std::iter::repeat(1.0).take(96000));
        assert_eq!(j.queued(), 3840);
    }

    #[test]
    fn keeps_sample_order() {
        let mut j = Jitter::default();
        j.configure(0, 1, 48000);
        j.push((0..8).map(|x| x as f32));
        assert_eq!(take(&mut j, 4), vec![0.0, 1.0, 2.0, 3.0]);
        assert_eq!(take(&mut j, 4), vec![4.0, 5.0, 6.0, 7.0]);
    }
}
