// Poster images chosen by an admin (festival offer and health packages), prepared in the browser before upload.

export const POSTER_MAX_WIDTH = 1600;
export const POSTER_MAX_BYTES = 2 * 1024 * 1024; // Matches the server limit

// Shrinks large photos before upload, so posters stay small and load fast
export const compressPoster = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, POSTER_MAX_WIDTH / image.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('POSTER_UNREADABLE'));
    };
    image.src = url;
  });

export const dataUrlBytes = (dataUrl: string) => Math.floor((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);

// datetime-local inputs use the admin's local time without a timezone
export const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
