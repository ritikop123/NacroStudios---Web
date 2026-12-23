export const isIPv4 = (value: string) => {
  const parts = value.split('.');
  return parts.length === 4 && parts.every((part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255);
};

export const isPort = (value: string) => /^[1-9]\d{0,4}$/.test(value) && Number(value) <= 65535;
