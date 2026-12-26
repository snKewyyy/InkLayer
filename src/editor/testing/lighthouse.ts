import type { Command } from '../commands';
import type { TextLayer } from '../model';

export const openLighthouse = {
  type: 'open',
  id: 'project-01',
  name: '灯塔',
  image: { id: 'image-01', fileName: 'lighthouse.png', width: 1024, height: 1536 },
} as const satisfies Command;

export const monologue = {
  id: 'text-01',
  type: 'text',
  name: '独白',
  visible: true,
  locked: false,
  opacity: 1,
  centerX: 275,
  bottom: 90,
  width: 500,
  rotation: 0,
  text: '灯塔亮了。\n我们回去吧。',
  style: {
    fontFamily: 'sans-serif',
    fontWeight: 700,
    fontSize: 42,
    fill: '#CEB465',
    letterSpacing: 1,
    lineHeight: 62,
    align: 'center',
  },
} as const satisfies TextLayer;
