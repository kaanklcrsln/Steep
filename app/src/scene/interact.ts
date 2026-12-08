import type { FurnitureDef } from '../data';
import { audio } from '../services/audio';
import { worldPose } from '../domain/room';
import { useRoom } from '../store/room';
import { useSettings } from '../store/settings';
import { toWorld } from './coords';
import { useUi } from '../store/ui';
import { sceneState } from './sceneState';

/** Etkileşimli eşyalar: eşyanın kendisi arayüzdür. */
export function onInteract(def: FurnitureDef, uid: string, screen?: { x: number; y: number; w: number; h: number }) {
  const ui = useUi.getState();
  ui.set({ lastInteractionAt: Date.now() });
  switch (def.interaction) {
    case 'lamp':
      ui.set({ lampOn: !sceneState.lampOn });
      audio.pit(sceneState.lampOn ? 0.8 : 1.2);
      return;
    case 'radio':
      audio.pit();
      if (ui.radioPlaying) { audio.stop(); ui.set({ radioPlaying: false }); }
      else { audio.play(useSettings.getState().audio.station % audio.stations.length); ui.set({ radioPlaying: true }); }
      return;
    case 'pomodoro': {
      // Bilgisayar: kamera ekrana yaklaşır, ekran tarayıcısı açılır
      const room = useRoom.getState();
      const item = room.items.find((i) => i.uid === uid);
      const chair = room.items.find((i) => i.itemId.startsWith('chair'));
      const pose = item && worldPose(item, room.items, room.size);
      const cp = chair && worldPose(chair, room.items, room.size);
      if (pose) {
        const [x, z] = toWorld(pose.x, pose.z, room.size);
        sceneState.focus = { x, y: pose.y / 100 + def.size.h / 200 + 0.02, z, yaw: cp ? cp.rotY : pose.rotY };
      }
      audio.pit(1.2);
      ui.set({ screenOpen: true, windowPicker: null, paintPicker: null, marketOpen: false, settingsOpen: false });
      return;
    }
    case 'window':
      audio.pit();
      ui.set({ windowPicker: screen ?? { x: 16, y: 16, w: 0, h: 48 }, preview: null });
      return;
    default:
      audio.pit(0.7);
  }
}
