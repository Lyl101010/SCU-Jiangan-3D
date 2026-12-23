"""Read the front eave against the two ground photos and the aerial.

Rows of the north photo refer to the building silhouette and can be on
other surfaces. Check those separately in the complete building.
"""
import json
import numpy as np
from check_library_piers import root, origin, score
from fit_library_covers import project
from fit_library_ring import image, lens, cameras, traces

study = json.loads((root/'library-eave-study.json').read_text())
step = json.loads((root/'library-west-study.json').read_text())['sources'][0]
cameras['step'] = lens(step['eye'],step['aim'],step['fov'])
traces['step'] = {'size':step['size']}
old = [[-34.42,27.65,-19.17],[-9.46,26.44,-19.17],-22.99]


def readings(eave,k):
    a,b,back = eave
    points = np.array([a,b])
    target = np.array(study[k])
    if k=='aerial':
        if isinstance(back,list):
            points = np.array(back)
        else:
            points[:,2] = back
        line = (project(points)-origin)[:,::-1]
        target = target[:,::-1]
    else:
        line = image(k,points)
    x,y = target.T
    u,v = line.T
    # Clip outside the segment. Otherwise a wall which ends well
    # before its measured corner can appear to fit every reading.
    t = np.clip((x-u[0])/(u[1]-u[0]),0,1)
    errors = np.hypot(x-u[0]-t*(u[1]-u[0]),y-v[0]-t*(v[1]-v[0]))
    return errors,np.linalg.norm(line[0]-target[0])


def report(eave):
    for key in ('front','step','aerial'):
        values,corner = readings(eave,key)
        score(key,values)
        print('first endpoint',round(corner,2))


if __name__ == '__main__':
    print('former')
    report(old)
    print('single corner based on the upper west jamb')
    report([[-35.836,26.85,-19.38],old[1],-20.82])
    print('shorter outer edge')
    report([[-33.14,27.54,-19.04],[-9.72,26.13,-17.69],-20.82])

    print('sloping coping')
    a,b,c,d = study['edge']
    report([a,b,[c,d]])
