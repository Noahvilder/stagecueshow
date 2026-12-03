//! ASIO output: the webview renders all channels and streams interleaved f32 PCM here;
//! a cpal ASIO stream plays it on the interface, so every hardware channel is reachable.
use crate::jitter::Jitter;
use std::sync::{Arc, Mutex};

pub struct Asio {
    pub buf: Arc<Mutex<Jitter>>,
    pub open: Mutex<Option<(String, u16, u32, std::sync::mpsc::Sender<()>)>>,
    /// Last error reported by the driver while the stream was running.
    pub err: Arc<Mutex<Option<String>>>,
    /// Safety buffer in milliseconds, chosen in the app's audio settings.
    pub target_ms: Mutex<u32>,
}

impl Default for Asio {
    fn default() -> Self {
        Asio { buf: Default::default(), open: Mutex::new(None), err: Default::default(), target_ms: Mutex::new(40) }
    }
}

#[derive(serde::Serialize)]
pub struct Info { pub channels: u16, pub rate: u32 }

#[derive(serde::Serialize)]
pub struct Status { pub name: String, pub channels: u16, pub rate: u32, pub target_ms: u32, pub queued_ms: u32, pub underruns: u64, pub error: Option<String> }

#[cfg(windows)]
mod imp {
    use super::*;
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
    use cpal::{FromSample, Sample, SizedSample};

    fn host() -> Result<cpal::Host, String> { cpal::host_from_id(cpal::HostId::Asio).map_err(|e| e.to_string()) }

    pub fn list() -> Vec<String> {
        host().ok().and_then(|h| h.output_devices().ok()).map(|d| d.filter_map(|x| x.name().ok()).collect()).unwrap_or_default()
    }

    fn build<T: SizedSample + FromSample<f32>>(dev: &cpal::Device, cfg: &cpal::StreamConfig, buf: Arc<Mutex<Jitter>>, err: Arc<Mutex<Option<String>>>) -> Result<cpal::Stream, String> {
        dev.build_output_stream(cfg, move |out: &mut [T], _| {
            let n = out.len();
            buf.lock().unwrap().fill(n, |i, v| out[i] = T::from_sample(v));
        }, move |e| { *err.lock().unwrap() = Some(e.to_string()); }, None).map_err(|e| e.to_string())
    }

    pub fn open(a: &Asio, name: &str) -> Result<Info, String> {
        let mut g = a.open.lock().unwrap();
        if let Some((n, ch, rate, _)) = g.as_ref() { if n == name { return Ok(Info { channels: *ch, rate: *rate }); } }
        *g = None; // stops previous stream thread
        let (res_tx, res_rx) = std::sync::mpsc::channel::<Result<(u16, u32), String>>();
        let (stop_tx, stop_rx) = std::sync::mpsc::channel::<()>();
        let buf = a.buf.clone();
        let err = a.err.clone();
        *a.err.lock().unwrap() = None;
        let want = name.to_string();
        std::thread::spawn(move || {
            let run = || -> Result<(cpal::Stream, u16, u32), String> {
                let dev = host()?.output_devices().map_err(|e| e.to_string())?.find(|d| d.name().ok().as_deref() == Some(want.as_str())).ok_or("ASIO-driver ikke fundet")?;
                let sc = dev.default_output_config().map_err(|e| e.to_string())?;
                let cfg: cpal::StreamConfig = sc.config();
                let s = match sc.sample_format() {
                    cpal::SampleFormat::F32 => build::<f32>(&dev, &cfg, buf.clone(), err.clone())?,
                    cpal::SampleFormat::I32 => build::<i32>(&dev, &cfg, buf.clone(), err.clone())?,
                    cpal::SampleFormat::I16 => build::<i16>(&dev, &cfg, buf.clone(), err.clone())?,
                    f => return Err(format!("Ukendt sampleformat {f:?}")),
                };
                s.play().map_err(|e| e.to_string())?;
                Ok((s, cfg.channels, cfg.sample_rate.0))
            };
            match run() {
                Ok((s, ch, rate)) => { let _ = res_tx.send(Ok((ch, rate))); let _ = stop_rx.recv(); drop(s); }
                Err(e) => { let _ = res_tx.send(Err(e)); }
            }
        });
        let (ch, rate) = res_rx.recv().map_err(|e| e.to_string())??;
        {
            let mut b = a.buf.lock().unwrap();
            b.configure(*a.target_ms.lock().unwrap(), ch, rate);
            b.reset();
        }
        *g = Some((name.to_string(), ch, rate, stop_tx));
        Ok(Info { channels: ch, rate })
    }
}

#[cfg(not(windows))]
mod imp {
    use super::*;
    pub fn list() -> Vec<String> { vec![] }
    pub fn open(_: &Asio, _: &str) -> Result<Info, String> { Err("ASIO findes kun på Windows".into()) }
}

#[tauri::command]
pub fn asio_list() -> Vec<String> { imp::list() }

#[tauri::command]
pub fn asio_open(name: String, st: tauri::State<'_, Asio>) -> Result<Info, String> { imp::open(&st, &name) }

/// Raw body = interleaved little-endian f32 frames for all device channels.
#[tauri::command]
pub fn asio_push(req: tauri::ipc::Request<'_>, st: tauri::State<'_, Asio>) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = req.body() else { return Err("forventede rå lyddata".into()) };
    st.buf.lock().unwrap().push(bytes.chunks_exact(4).map(|c| f32::from_le_bytes([c[0], c[1], c[2], c[3]])));
    Ok(())
}

/// Sets the safety buffer (10-200 ms); applies at once to an open driver.
#[tauri::command]
pub fn asio_config(target_ms: u32, st: tauri::State<'_, Asio>) {
    let ms = target_ms.clamp(10, 200);
    *st.target_ms.lock().unwrap() = ms;
    if let Some((_, ch, rate, _)) = st.open.lock().unwrap().as_ref() { st.buf.lock().unwrap().configure(ms, *ch, *rate); }
}

/// What the open driver is doing right now; None when no ASIO driver is in use.
#[tauri::command]
pub fn asio_status(st: tauri::State<'_, Asio>) -> Option<Status> {
    let g = st.open.lock().unwrap();
    let (name, ch, rate, _) = g.as_ref()?;
    let b = st.buf.lock().unwrap();
    let per_ms = (*ch as usize * *rate as usize / 1000).max(1);
    Some(Status {
        name: name.clone(), channels: *ch, rate: *rate,
        target_ms: *st.target_ms.lock().unwrap(),
        queued_ms: (b.queued() / per_ms) as u32,
        underruns: b.underruns,
        error: st.err.lock().unwrap().clone(),
    })
}

/// Releases the driver so another program (or another driver) can use the interface.
#[tauri::command]
pub fn asio_close(st: tauri::State<'_, Asio>) {
    *st.open.lock().unwrap() = None; // dropping the sender ends the stream thread
    st.buf.lock().unwrap().reset();
}
