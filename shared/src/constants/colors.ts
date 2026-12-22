import { CARDS } from './cards.js';
import { CATEGORIES } from './categories.js';

export const cardColor = (name: string) => CARDS.find((c) => c.name === name)?.color ?? '#ccc';
export const categoryColor = (name: string) => CATEGORIES.find((c) => c.name === name)?.color ?? '#ccc';
