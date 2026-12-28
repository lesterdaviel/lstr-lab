import Hero from './ui/Hero';
import { GameViewer } from './ui/Play';
import Achievements from './ui/achievements/Achievements';
import BusinessCard from './ui/BusinessCard';

// Experiencia principal: el edificio a pantalla completa. El contenido editorial vive en /portfolio/.
// Entre modos se navega con enlaces normales: carga completa, sin el motor 3D en el portfolio y sin restos en memoria.
export default function Home() {
  return (
    <>
      <Hero />
      <GameViewer />
      <Achievements />
      <BusinessCard />
    </>
  );
}
