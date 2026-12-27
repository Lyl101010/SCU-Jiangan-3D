"""Estimate the stepped stone border in the east forecourt.

Use the original 1000 × 667 backlit photograph or an unscaled gateDusk
render. The two cameras in the study are fixed by the arch, not by the
paving. Results are a consistency check, not centimetre measurements.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image

SHOTS = {
    'gate': ((551.16,2.26,-336.40), (521.36,9.39,-316.19), 51.87, (1024,682)),
    'gateDusk': ((543.73,1.49,-332.67), (520.93,9.84,-315.45), 49.7, (1000,667)),
}


def metre_grid(shot):
    eye, target, fov, (w,h) = SHOTS[shot]
    yaw = np.pi/2 + np.arctan(.7675)
    u = np.array([np.cos(yaw),0,-np.sin(yaw)])
    v = np.array([np.sin(yaw),0,np.cos(yaw)])
    delta = np.array(eye)-np.array([513.88,.084,-309.9])-9*v
    forward = np.subtract(target,eye)
    forward /= np.linalg.norm(forward)
    right = np.cross(forward,[0.,1.,0.])
    right /= np.linalg.norm(right)
    up = np.cross(right,forward)
    # Only keep the ground in the bottom quarter of the frame.
    rows = np.arange(h)[3*h//4:]
    xx = np.arange(w)-w*.5+.5
    yy = h*.5-rows-.5
    ray = (forward*h*.5/np.tan(np.deg2rad(fov/2))+
           xx[:,None]*right+yy[:,None,None]*up)
    depth = -delta[1]/ray[:,:,1,None]
    world = delta+ray*depth
    return rows,world@u,world@v


def contrast(axis, light, trial, inner, start, end):
    offset = np.abs(axis-trial)
    strip = light[offset < inner]
    adjacent = light[(offset > start) & (offset < end)]
    if len(strip) < 25 or len(adjacent) < 50:
        return None
    a, b = np.median(strip), np.median(adjacent)
    return float(a-b), float(trial), float(a), float(b)


def bands(shot, path):
    rows, u, v = metre_grid(shot)
    with Image.open(path) as picture:
        if picture.size != SHOTS[shot][-1]:
            raise ValueError(f"Use {SHOTS[shot][-1]} for {shot}")
        light = np.asarray(picture.convert('RGB'))[rows] @ [.213,.715,.072]
    for side in (-1,1):
        x = u*side
        for section, axis, along, low, high, start, stop, expected in (
            ("near arch", x,v,6.,12.2,8.5,9.5,9.08),
            ("outer", x,v,14.,17.,5.75,6.75,6.30),
            ("across", v,x,6.7,8.6,10.,15.4,13.10),
        ):
            mask = (along > low) & (along < high) & (axis > start-1) & (axis < stop+1)
            coord, intensity = axis[mask], light[mask]
            span = (.105,.37,.84) if section == "across" else (.094,.23,.42)
            probes = [contrast(coord, intensity, probe, *span) for probe in np.arange(start,stop,.025)]
            hits = [r for r in probes if r is not None]
            if not hits:
                continue
            diff,pos,stone,base = max(hits)
            target = contrast(coord, intensity, expected, *span)
            ref = "n/a" if target is None else f"{target[0]:+.1f}"
            print(f"{side:+} {section:10s} {pos:6.3f} m  band {stone:5.1f}  adjacent {base:5.1f}  "
                  f"peak {diff:+5.1f}  at model {ref}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('images', type=Path, nargs='+')
    parser.add_argument('--shot', choices=SHOTS, default='gateDusk')
    args = parser.parse_args()
    for path in args.images:
        print(path.name)
        bands(args.shot, path)


if __name__ == '__main__':
    main()
