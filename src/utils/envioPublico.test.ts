import { describe, expect, it } from 'vitest';
import { validarEnvioPublico } from './envioPublico';

describe('Envío público: consentimiento, correo opcional y campo trampa (A12, A13)', () => {
  it('sin consentimiento no se acepta', () => {
    expect(validarEnvioPublico({}).errores.consentimiento).toBeDefined();
    expect(validarEnvioPublico({ consentimiento: 'true' }).errores.consentimiento).toBeDefined();
    expect(validarEnvioPublico({ consentimiento: true }).errores).toEqual({});
  });

  it('normaliza el correo y rechaza uno mal escrito', () => {
    expect(validarEnvioPublico({ consentimiento: true, correo: '  Ana.Q@Gmail.COM ' }).correo).toBe('ana.q@gmail.com');
    expect(validarEnvioPublico({ consentimiento: true, correo: '' }).correo).toBeUndefined();
    expect(validarEnvioPublico({ consentimiento: true, correo: 'ana@' }).errores.correo).toBeDefined();
  });

  it('detecta el campo trampa lleno', () => {
    expect(validarEnvioPublico({ consentimiento: true, sitio_web: 'http://spam.example' }).esAutomatico).toBe(true);
    expect(validarEnvioPublico({ consentimiento: true, sitio_web: '' }).esAutomatico).toBe(false);
  });
});
