#!/usr/bin/env python3
"""Tolak Studio ses üreticisi: telifsiz, sıfırdan sentezlenen oyun efektleri.

Kullanım:
  python3 scripts/ses-uret.py <hedef-klasör> [--tohum 7] [--tema parlak|derin|retro]
Her çalıştırma aynı tohumla aynı sesleri üretir; tohum değişince oyunun "ses imzası" değişir.
Çıktı: <ad>.wav ve <ad>.ogg (ffmpeg varsa). Hepsi bize aittir, lisans sorunu yoktur.
"""
import sys, os, subprocess, argparse
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100


def zarf(n, a=0.005, d=0.1, s=0.0, r=0.1):
    """ADSR benzeri zarf (saniye cinsinden süreler)."""
    e = np.zeros(n)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na, nd, nr = max(na, 1), max(nd, 1), max(nr, 1)
    ns = max(n - na - nd - nr, 0)
    e[:na] = np.linspace(0, 1, na)
    e[na:na + nd] = np.linspace(1, s, nd)[: max(min(nd, n - na), 0)]
    e[na + nd:na + nd + ns] = s
    k = n - nr
    if k > 0:
        e[k:] = np.linspace(e[k - 1] if k > 0 else s, 0, n - k)
    return e


def osc(f, n, tur="sin"):
    """f: sabit frekans ya da n uzunluğunda frekans dizisi."""
    f = np.full(n, f, dtype=float) if np.isscalar(f) else f
    faz = 2 * np.pi * np.cumsum(f) / SR
    if tur == "sin": return np.sin(faz)
    if tur == "kare": return np.sign(np.sin(faz)) * 0.6
    if tur == "testere": return 2 * ((faz / (2 * np.pi)) % 1) - 1
    if tur == "ucgen": return 2 * np.abs(2 * ((faz / (2 * np.pi)) % 1) - 1) - 1
    raise ValueError(tur)


def filtre(x, tur, fc, order=2):
    b, a = butter(order, np.array(fc) / (SR / 2), btype=tur)
    return lfilter(b, a, x)


def gurultu(n, rng):
    return rng.uniform(-1, 1, n)


def yanki(x, sure=0.18, karisim=0.22, rng=None):
    n = int(sure * SR)
    ir = (rng or np.random.default_rng(1)).normal(0, 1, n) * np.exp(-np.linspace(0, 7, n))
    ir = filtre(ir, "low", 5000)
    x = np.pad(x, (0, n))
    y = np.convolve(x, ir)[: len(x)]
    y = y / (np.max(np.abs(y)) + 1e-9)
    return (1 - karisim) * x + karisim * y * np.max(np.abs(x))


def normalle(x, tepe=0.89):
    x = x - np.mean(x)
    return x / (np.max(np.abs(x)) + 1e-9) * tepe


# Notalar: tema, nota dizisini (yarım ses adımı) belirler → oyuna "ses rengi" verir
TEMALAR = {
    "parlak": dict(kok=523.25, gam=[0, 4, 7, 12], tur="ucgen"),
    "derin": dict(kok=261.63, gam=[0, 3, 7, 10], tur="sin"),
    "retro": dict(kok=440.0, gam=[0, 2, 7, 9], tur="kare"),
}
nota = lambda kok, adim: kok * 2 ** (adim / 12)


def coin(rng, T):
    n = int(0.28 * SR)
    f = np.where(np.arange(n) < n * 0.3, nota(T["kok"], T["gam"][2]), nota(T["kok"], T["gam"][3]))
    s = osc(f, n, T["tur"]) * zarf(n, 0.002, 0.08, 0.3, 0.12)
    s += 0.3 * osc(f * 2.01, n, "sin") * zarf(n, 0.002, 0.05, 0.1, 0.1)
    return yanki(s, 0.12, 0.15, rng)


def vurus(rng, T):
    n = int(0.16 * SR)
    f = np.linspace(260, 70, n)
    s = osc(f, n, "sin") * zarf(n, 0.001, 0.05, 0.2, 0.08)
    s += 0.5 * filtre(gurultu(n, rng), "band", [800, 4000]) * zarf(n, 0.001, 0.03, 0.0, 0.05)
    return s


def seviye_atla(rng, T):
    parcalar = []
    for i, ad in enumerate(T["gam"] + [T["gam"][-1] + 5]):
        n = int(0.14 * SR)
        f = nota(T["kok"], ad)
        s = osc(f, n, T["tur"]) * zarf(n, 0.004, 0.05, 0.6, 0.05) + 0.25 * osc(f * 2, n, "sin") * zarf(n, 0.004, 0.05, 0.4, 0.05)
        parcalar.append(s)
    x = np.concatenate(parcalar + [np.zeros(int(0.05 * SR))])
    return yanki(x, 0.4, 0.3, rng)


def patlama(rng, T):
    n = int(0.7 * SR)
    g = gurultu(n, rng)
    fc = np.linspace(3500, 180, n)
    parcalar = np.array_split(g, 24)
    out = np.concatenate([filtre(p, "low", fc[int(i * n / 24)], 2) for i, p in enumerate(parcalar)])
    alt = osc(np.linspace(110, 32, n), n, "sin")
    return (out * 0.8 + alt * 0.9) * zarf(n, 0.002, 0.15, 0.35, 0.35)


def boss_gelis(rng, T):
    n = int(1.4 * SR)
    f = np.linspace(55, 48, n) * (1 + 0.02 * np.sin(np.linspace(0, 40, n)))
    s = (osc(f, n, "testere") * 0.5 + osc(f * 1.5, n, "kare") * 0.2 + osc(f * 0.5, n, "sin")) * zarf(n, 0.15, 0.3, 0.7, 0.5)
    s = filtre(s, "low", 900)
    s += 0.2 * filtre(gurultu(n, rng), "low", 400) * zarf(n, 0.4, 0.3, 0.3, 0.5)
    return yanki(s, 0.5, 0.3, rng)


def ui_tik(rng, T):
    n = int(0.07 * SR)
    return osc(nota(T["kok"], T["gam"][0]), n, "sin") * zarf(n, 0.001, 0.02, 0.0, 0.04) + 0.3 * filtre(gurultu(n, rng), "high", 3000) * zarf(n, 0.0005, 0.01, 0, 0.02)


def pickup(rng, T):
    n = int(0.22 * SR)
    f = np.linspace(nota(T["kok"], T["gam"][0]), nota(T["kok"], T["gam"][3]), n)
    return yanki(osc(f, n, T["tur"]) * zarf(n, 0.003, 0.06, 0.4, 0.1), 0.1, 0.12, rng)


def hasar_aldim(rng, T):
    n = int(0.3 * SR)
    f = np.linspace(180, 55, n)
    s = osc(f, n, "testere") * zarf(n, 0.001, 0.08, 0.3, 0.15)
    return filtre(s, "low", 1200) + 0.3 * filtre(gurultu(n, rng), "band", [300, 2000]) * zarf(n, 0.001, 0.05, 0, 0.1)


def swoosh(rng, T):
    n = int(0.35 * SR)
    g = gurultu(n, rng)
    fc = np.geomspace(300, 5000, n)
    out = np.concatenate([filtre(p, "band", [fc[int(i * n / 20)] * 0.7, fc[int(i * n / 20)]], 2) for i, p in enumerate(np.array_split(g, 20))])
    return out * np.sin(np.linspace(0, np.pi, n)) ** 1.5


def zafer(rng, T):
    notlar = [0, 4, 7, 12, 16, 19, 24]
    out = []
    for i, ad in enumerate(notlar):
        n = int((0.12 if i < 6 else 0.7) * SR)
        f = nota(T["kok"] / 2, ad)
        out.append(osc(f, n, T["tur"]) * zarf(n, 0.004, 0.06, 0.7, 0.2 if i == 6 else 0.04) + 0.3 * osc(f * 2, n, "sin") * zarf(n, 0.004, 0.06, 0.5, 0.1))
    return yanki(np.concatenate(out), 0.6, 0.35, rng)


def yenilgi(rng, T):
    out = []
    for i, ad in enumerate([7, 3, 0, -5]):
        n = int((0.22 if i < 3 else 0.8) * SR)
        f = nota(T["kok"] / 2, ad)
        out.append(osc(f, n, "ucgen") * zarf(n, 0.01, 0.1, 0.5, 0.25 if i == 3 else 0.06))
    return yanki(filtre(np.concatenate(out), "low", 2500), 0.4, 0.3, rng)


SESLER = dict(coin=coin, vurus=vurus, seviye_atla=seviye_atla, patlama=patlama, boss_gelis=boss_gelis, ui_tik=ui_tik,
              pickup=pickup, hasar_aldim=hasar_aldim, swoosh=swoosh, zafer=zafer, yenilgi=yenilgi)


def kaydet(x, yol):
    import wave
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(yol, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    ogg = yol[:-4] + ".ogg"
    try:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", yol, "-c:a", "libvorbis", "-q:a", "5", ogg], check=True)
    except Exception:
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("hedef"); ap.add_argument("--tohum", type=int, default=7); ap.add_argument("--tema", default="parlak", choices=TEMALAR)
    a = ap.parse_args()
    os.makedirs(a.hedef, exist_ok=True)
    T = TEMALAR[a.tema]
    for ad, fn in SESLER.items():
        rng = np.random.default_rng(a.tohum * 1000 + sum(map(ord, ad)))
        kaydet(normalle(fn(rng, T), 0.85), os.path.join(a.hedef, f"{ad}.wav"))
    print(f"{len(SESLER)} ses üretildi → {a.hedef} (tema={a.tema}, tohum={a.tohum})")


if __name__ == "__main__":
    main()
