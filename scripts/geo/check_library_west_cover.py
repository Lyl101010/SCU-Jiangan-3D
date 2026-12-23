"""Estimate the small west return. Dimensions are not surveyed.

Use the same local roof observation frame as the contour check.
The western constraint comes from a region of the reference photograph
where no sky is visible, not from an identifiable fixture.
"""
from check_library_piers import origin,root,score
from fit_library_covers import covers,project
from fit_library_ring import image
import json
import numpy as np

study = json.loads((root/'library-west-cover.json').read_text())
left,rear,right,end,h = study['estimate']
plate = np.array([[left,h,rear],[left,h,end],[right,h,end],[right,h,rear]])
join = covers['near'][1]-covers['near'][4]/2
face = np.array([[left,h,rear],[left,h,join],[left,25.79,join],[left,25.79,rear]])


def report():
    score('aerial',np.linalg.norm(project(plate)-origin-study['aerial'],axis=1))
    west = image('west',face)
    x,y = np.array(study['west']).T
    top = np.interp(x,*west[:2].T)
    bottom = np.interp(x,*west[3:1:-1].T)
    print('near seam',round(join,3),'west screen range',west.round(2).tolist())
    assert np.all((west[0,0]<x)&(x<west[1,0]))
    assert np.all((top<y)&(y<bottom))
    print('samples behind upper edge',len(x),'minimum margin in pixels',round((y-top).min(),2))


if __name__ == '__main__':
    report()
