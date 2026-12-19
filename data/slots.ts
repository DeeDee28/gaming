import ratings from './fighter-stats.json';

// The order here matches the columns in fighter-stats.json.
export const slots = ['strength', 'combat', 'intellect', 'body', 'abilities', 'sensei', 'speed'] as const;
export type Slot = typeof slots[number];
export type Build = Partial<Record<Slot, string>>;
export const slotLabels: Record<Slot, string> = {
  strength: 'Сила', combat: 'Боевые навыки', intellect: 'Интеллект', body: 'Тело',
  abilities: 'Способности', sensei: 'Сенсей', speed: 'Скорость',
};

export function slotScore(id: string, slot: Slot) {
  return ratings[id as keyof typeof ratings][slots.indexOf(slot)];
}
