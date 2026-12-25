"""Folders. The KiCad files come from the engineering-projects repo: clone it next to this one, or point PROJECTS at it."""

import os

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(HERE, '..', '..'))
ASSETS = os.environ.get('ASSETS', os.path.join(SITE, 'assets'))
PROJECTS = os.environ.get('PROJECTS', os.path.join(SITE, '..', 'engineering-projects'))
BOARDS = {
    'fc': PROJECTS + '/drone-flight-controller/kicad/drone-flight-controller.kicad_pcb',
    'dk': PROJECTS + '/gud-drone-devkit/kicad/DevKit.kicad_pcb',
}
