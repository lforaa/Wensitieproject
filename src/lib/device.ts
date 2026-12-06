const KEY = 'device_id';

/**
 * Bu tarayıcıya ait rastgele bir kimlik. Kayıt ve girişte sunucuya gönderilir;
 * sunucu sadece tuzlanmış özetini saklar. Tarayıcı verisi silinirse / gizli sekme
 * kullanılırsa yenilenir, bu yüzden tek başına değil IP sınırı ve robot doğrulamasıyla birlikte çalışır.
 */
export function getDeviceId(): string {
  try {
    let v = localStorage.getItem(KEY);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(KEY, v);
    }
    return v;
  } catch {
    return '';
  }
}
