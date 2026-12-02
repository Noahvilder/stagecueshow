import type { CSSProperties } from 'react'

// Email clients cannot resolve app CSS variables; these mirror the light theme.
const colors = { background: '#ffffff', foreground: '#171717', muted: '#55575d', border: '#c7c7c7', go: '#248a3d' }
export const main: CSSProperties = { backgroundColor: colors.background, fontFamily: 'Archivo, Arial, sans-serif' }
export const container: CSSProperties = { maxWidth: '560px', padding: '32px 25px', borderTop: `4px solid ${colors.go}` }
export const brand: CSSProperties = { fontSize: '18px', fontWeight: 700, color: colors.foreground, margin: '0 0 28px' }
export const h1: CSSProperties = { fontSize: '24px', fontWeight: 700, color: colors.foreground, margin: '0 0 20px' }
export const text: CSSProperties = { fontSize: '15px', color: colors.muted, lineHeight: '1.6', margin: '0 0 24px' }
export const link: CSSProperties = { color: colors.go, textDecoration: 'underline' }
export const button: CSSProperties = { backgroundColor: colors.go, color: colors.background, fontSize: '15px', fontWeight: 600, borderRadius: '6px', padding: '12px 20px', textDecoration: 'none' }
export const footer: CSSProperties = { fontSize: '13px', color: colors.muted, lineHeight: '1.6', borderTop: `1px solid ${colors.border}`, paddingTop: '20px', margin: '28px 0 0' }
export const codeStyle: CSSProperties = { fontFamily: 'Courier, monospace', fontSize: '28px', fontWeight: 700, color: colors.foreground, margin: '0 0 30px' }
