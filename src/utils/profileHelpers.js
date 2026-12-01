/**
 * Calcula la edad exacta en años a partir de una fecha ISO (YYYY-MM-DD).
 */
export function calculateAgeFromBirthDate(birthDateStr) {
  if (!birthDateStr) return null;
  const dob = new Date(birthDateStr + 'T00:00:00');
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

/**
 * Formatea YYYY-MM-DD a DD/MM/YYYY.
 */
export function formatBirthDateDisplay(birthDateStr) {
  if (!birthDateStr) return '';
  const parts = String(birthDateStr).split('-');
  if (parts.length !== 3) return birthDateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Lee y comprime una imagen (o lee un PDF pequeño) a DataURL para guardar en Supabase JSONB.
 */
export function readAndCompressFile(file, { maxWidth = 800, quality = 0.72 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Archivo vacío'));

    if (!file.type.startsWith('image/')) {
      if (file.size > 1.5 * 1024 * 1024) {
        return reject(new Error('El documento PDF/archivo supera 1.5 MB. Por favor usa uno más liviano.'));
      }
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, type: file.type, dataUrl: reader.result });
      reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve({ name: file.name, type: 'image/jpeg', dataUrl: compressed });
      };
      img.onerror = () => reject(new Error('Imagen inválida'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(file);
  });
}
