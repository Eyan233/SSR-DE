//! CPU kernels for SSR-DE. No random draws, policy choices, or state mutations.
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
type Point = (f64, f64);

fn position(p: &[Point], t: f64, cursor: &mut usize) -> f64 {
    if t <= p[0].0 {
        return p[0].1;
    }
    if t >= p[p.len() - 1].0 {
        return p[p.len() - 1].1;
    }
    while *cursor + 1 < p.len() && p[*cursor + 1].0 <= t {
        *cursor += 1;
    }
    if *cursor + 1 >= p.len() {
        return p[*cursor].1;
    }
    let (a, x) = p[*cursor];
    let (b, y) = p[*cursor + 1];
    if b - a <= 1e-12 {
        y
    } else {
        x + (y - x) * ((t - a) / (b - a))
    }
}

/// Evaluate the same breakpoint set, tolerances and interpolation as the Python decoder.
/// The slices include one predecessor and successor for interpolation.
#[pyfunction]
fn conflict(
    a: Vec<Point>,
    b: Vec<Point>,
    left: bool,
    gap: f64,
    lo: f64,
    hi: f64,
    first: bool,
) -> Option<(f64, f64)> {
    if a.is_empty() || b.is_empty() {
        return None;
    }
    let mut times = Vec::with_capacity(a.len() + b.len() + 2);
    times.extend([lo, hi]);
    times.extend(
        a.iter()
            .chain(&b)
            .map(|p| p.0)
            .filter(|&t| t >= lo - 1e-9 && t <= hi + 1e-9),
    );
    times.sort_unstable_by(f64::total_cmp);
    times.dedup();
    let (mut i, mut j) = (0, 0);
    let mut bounds = None;
    for (k, &t) in times.iter().enumerate() {
        let dx = position(&b, t, &mut j) - position(&a, t, &mut i);
        if (if left { dx } else { -dx }) + 1e-7 < gap {
            if first {
                return Some((t.max(lo), t));
            }
            let start = bounds.map_or(times[k.saturating_sub(1)], |(x, _)| x);
            let end = if t >= hi - 1e-9 || k + 1 == times.len() {
                f64::INFINITY
            } else {
                times[k + 1]
            };
            bounds = Some((start, end));
        }
    }
    bounds
}

type Tap = (f64, usize, f64, f64, f64, f64, Vec<usize>);
/// Only announced quantities and observed progress are inputs. Stable order matters on ties.
#[pyfunction]
fn fillings(
    taps: Vec<Tap>,
    held: Vec<f64>,
    cap: f64,
    now: f64,
    safe: f64,
    tail: f64,
    spread: f64,
) -> PyResult<Vec<(f64, usize, usize)>> {
    let mut rows = Vec::new();
    for (idx, (mut clock, mut turn, start, nominal, poured, rate, lines)) in
        taps.into_iter().enumerate()
    {
        if lines.is_empty() || !(cap > 0.0 && rate > 0.0) {
            return Err(PyValueError::new_err("invalid tap"));
        }
        let factor = if now >= start { tail } else { safe };
        let mut left = (nominal * (1.0 + factor * spread) - poured).max(2.0);
        let first = turn;
        while left > 1.0 {
            let site = lines[turn % lines.len()];
            let load = held
                .get(site)
                .ok_or_else(|| PyValueError::new_err("unknown pickup site"))?;
            rows.push((clock, site, idx));
            let tons = (cap - if turn == first { *load } else { 0.0 }).min(left);
            clock += tons / rate;
            left -= tons;
            turn += 1;
        }
    }
    rows.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));
    Ok(rows)
}

/// Find all track and junction reservations in one native call. Preserve segment order.
#[pyfunction]
#[allow(clippy::too_many_arguments)]
fn windows(
    stretches: Vec<(f64, f64, Py<PyAny>)>,
    r0: f64,
    r1: f64,
    near: f64,
    far: f64,
    start: f64,
    duration: f64,
    eps: f64,
) -> Vec<(Py<PyAny>, f64, f64)> {
    let mut out = Vec::with_capacity(stretches.len());
    let (a0, b0, span) = (r0 + near, r0 + far, r1 - r0);
    for (low, high, resource) in stretches {
        let (mut l, mut h) = (0.0_f64, 1.0_f64);
        if span.abs() < eps {
            if !(a0 < high && b0 > low) {
                continue;
            }
        } else {
            let (u, v) = ((high - a0) / span, (low - b0) / span);
            if span > 0.0 {
                h = h.min(u);
                l = l.max(v);
            } else {
                l = l.max(u);
                h = h.min(v);
            }
        }
        if l < h {
            out.push((resource, start + duration * l, start + duration * h));
        }
    }
    out
}

#[pymodule]
fn ssr_kernels(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(conflict, m)?)?;
    m.add_function(wrap_pyfunction!(fillings, m)?)?;
    m.add_function(wrap_pyfunction!(windows, m)?)?;
    Ok(())
}
