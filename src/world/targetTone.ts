// These surfaces use the same exposure even on linear motion and mirror
// targets. Normal materials keep Three's <tonemapping_fragment> so the
// shared reflection program can bypass that display-only conversion.
export const toneOnEveryTarget=`
  #ifdef TONE_MAPPING
    gl_FragColor.rgb=toneMapping(gl_FragColor.rgb);
  #else
    gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb);
  #endif`
