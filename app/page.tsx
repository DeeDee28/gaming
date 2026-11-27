import Arena from './arena';
import { characters } from '../data/characters';
export default function Home() { return <Arena roster={characters.map(({rating,...card})=>card)} />; }
