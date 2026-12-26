/**
 * Bloque de privacidad de los formularios públicos (plan de mejoras, A12 y A13):
 * aviso de privacidad, correo opcional para evitar duplicados, campo trampa oculto y
 * casilla de consentimiento (obligatoria y sin marcar por defecto).
 */
import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { AVISO_PRIVACIDAD, CAMPO_TRAMPA, TEXTO_CONSENTIMIENTO } from '../../utils/envioPublico';
import type { DatosEnvio } from '../../utils/api';
import type { Errores } from '../../utils/validacion';
import { CampoTexto } from './Formulario';

export const ENVIO_VACIO: DatosEnvio = { consentimiento: false, correo: '', sitio_web: '' };

export function BloquePrivacidad({
  prefijo,
  valor,
  onCambiar,
  errores
}: {
  prefijo: string;
  valor: DatosEnvio;
  onCambiar: (v: DatosEnvio) => void;
  errores: Errores;
}) {
  return (
    <section className="border border-slate-200 rounded-md bg-white p-4 space-y-3" aria-labelledby={`${prefijo}-privacidad`}>
      <h2 id={`${prefijo}-privacidad`} className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <ShieldCheck className="w-4 h-4 text-institucional" aria-hidden="true" />
        Aviso de privacidad
      </h2>
      <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600">
        {AVISO_PRIVACIDAD.map((linea) => (
          <li key={linea}>{linea}</li>
        ))}
      </ul>
      <CampoTexto
        id={`${prefijo}-correo`}
        etiqueta="Correo (opcional, solo para evitar respuestas repetidas)"
        valor={valor.correo ?? ''}
        onCambiar={(correo) => onCambiar({ ...valor, correo })}
        error={errores.correo}
        autoComplete="email"
        inputMode="email"
      />
      {/* Campo trampa: oculto para las personas; los programas automáticos lo llenan. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor={`${prefijo}-${CAMPO_TRAMPA}`}>Sitio web</label>
        <input
          id={`${prefijo}-${CAMPO_TRAMPA}`}
          name={CAMPO_TRAMPA}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={valor.sitio_web ?? ''}
          onChange={(e) => onCambiar({ ...valor, sitio_web: e.target.value })}
        />
      </div>
      <div>
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={valor.consentimiento}
            onChange={(e) => onCambiar({ ...valor, consentimiento: e.target.checked })}
            aria-invalid={errores.consentimiento ? true : undefined}
            data-testid={`${prefijo}-consentimiento`}
          />
          <span>
            {TEXTO_CONSENTIMIENTO} <span className="text-resalte">*</span>
          </span>
        </label>
        {errores.consentimiento && <p className="mt-1 text-xs text-resalte">{errores.consentimiento}</p>}
      </div>
    </section>
  );
}
