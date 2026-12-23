import { resolveResource, convertFileSrc } from '@tauri-apps/api/path';

async function carregarImatge() {
  const resourcePath = await resolveResource('assets/images/test.jpg');
  const imageUrl = convertFileSrc(resourcePath);
  console.log('URL de la imatge:', imageUrl);
  // Pots assignar-la a un <img> del HTML
  const img = document.querySelector('img') as HTMLImageElement;
  if (img) img.src = imageUrl;
}
carregarImatge();
