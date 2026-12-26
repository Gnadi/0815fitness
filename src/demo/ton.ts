// Alarm für den Fahrer: Gong und Ansage, damit er beim Fahren nicht aufs Handy schauen muss.
let audio: AudioContext | undefined

/** Browser erlauben Ton erst nach einem Tipp. Deshalb beim ersten Knopf in der Demo aufrufen, geläutet wird später. */
export function wecke() {
  try {
    // Ohne diese Angabe bleibt ein iPhone still, dessen Stummschalter an ist.
    const sitzung = (navigator as { audioSession?: { type: string } }).audioSession
    if (sitzung) sitzung.type = 'playback'
    audio ??= new AudioContext()
    void audio.resume()
  } catch { /* Kein Ton möglich. */ }
}

export function gong() {
  try {
    navigator.vibrate?.([250, 120, 250])
    audio ??= new AudioContext()
    void audio.resume()
    for (const [i, hertz] of [659, 880, 659, 880].entries()) {
      const beginn = audio.currentTime + i * 0.22
      const ton = audio.createOscillator()
      const laut = audio.createGain()
      ton.frequency.value = hertz
      ton.type = 'triangle'
      laut.gain.setValueAtTime(0.0001, beginn)
      laut.gain.exponentialRampToValueAtTime(0.35, beginn + 0.02)
      laut.gain.exponentialRampToValueAtTime(0.0001, beginn + 0.2)
      ton.connect(laut).connect(audio.destination)
      ton.start(beginn)
      ton.stop(beginn + 0.21)
    }
  } catch { /* Kein Ton möglich: Der Bildschirm zeigt die Anfrage trotzdem. */ }
}

export function sage(text: string) {
  if (!('speechSynthesis' in window)) return
  const ansage = new SpeechSynthesisUtterance(text)
  ansage.lang = 'de-AT'
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(ansage)
}

export const still = () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel() }
