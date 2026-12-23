"""Compare the west wall to the low arc along two independent view rays.

The foreground top is fitted in these views. Keep the selected low arc
fixed so its visible strip can then be inspected through the same camera.
"""
import json
import numpy as np
from scipy.optimize import least_squares
from check_library_piers import root, score, shape
from fit_library_ring import lens, cameras, traces, image

views = json.loads((root/'library-west-study.json').read_text())['sources']
step = views[0]
cameras['step'] = lens(step['eye'],step['aim'],step['fov'])
traces['step'] = {'size':step['size']}
measures = json.loads((root/'library-west-lip-study.json').read_text())
arc = shape(**json.loads((root/'library-return.json').read_text()))[2]


def edge(h):
    # The raised stone corner next to the front entrance is shared with
    # the other facade. Fit only the height closer to the lake.
    return np.array([[-35.836,h,-59.4],[-35.836,26.85,-19.38]])


def error(h,key,section='wall'):
    x,y = np.array(measures[key][section]).T
    return np.interp(x,*image(key,edge(h)).T)-y


def fit(keys=('step','west')):
    def residual(p):
        return np.concatenate([error(p[0],key) for key in keys])
    return least_squares(residual,[25],loss='soft_l1').x[0]


def report(h):
    print('lake end height',h)
    for k in ('step','west'):
        score(k+' wall',error(h,k))
        u,v = image(k,arc).T
        x,y = np.array(measures[k]['ring']).T
        start = np.argmin(u)
        ring = np.interp(x,u[start:],v[start:])
        model = np.interp(x,*image(k,edge(h)).T)
        gap = np.interp(x,*np.array(measures[k]['wall']).T)-y
        # Geometric difference, ignoring the depth of parapet and joints.
        score(k+' exposed height',np.maximum(0,model-ring)-gap)
    score('front end control',error(h,'step','check'))


if __name__ == '__main__':
    for k in ('step','west'):
        print(k,round(fit([k]),3))
    chosen = round(fit(),2)
    assert chosen==24.4
    report(25.77)
    report(chosen)
