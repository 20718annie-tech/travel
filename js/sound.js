/**
 * Tone.js 夢幻音樂盒與煙火音效引擎
 */
window.DisneySoundEngine = (function () {
    class DisneySoundEngine {
        constructor() {
            this.ready = false;
            this.muted = true;
            this.musicBox = null;
            this.pad = null;
            this.noiseSynth = null;
            this.loop = null;
        }

        async init() {
            if (this.ready || typeof window.Tone === "undefined") return;
            try {
                await Tone.start();

                this.musicBox = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: "sine" },
                    envelope: { attack: 0.01, decay: 0.45, sustain: 0.15, release: 1.4 }
                }).toDestination();
                this.musicBox.volume.value = -14;

                this.pad = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: "triangle" },
                    envelope: { attack: 0.9, decay: 0.5, sustain: 0.6, release: 2.0 }
                }).toDestination();
                this.pad.volume.value = -23;

                this.noiseSynth = new Tone.NoiseSynth({
                    noise: { type: "pink" },
                    envelope: { attack: 0.01, decay: 0.35, sustain: 0, release: 0.2 }
                }).toDestination();
                this.noiseSynth.volume.value = -18;

                Tone.Transport.bpm.value = 104;

                const dreamyNotes = [
                    { time: "0:0", chord: ["C4", "E4", "G4"], notes: ["G5", "E6", "D6", "C6"] },
                    { time: "1:0", chord: ["F3", "A3", "C4"], notes: ["A5", "C6", "F6", "E6"] },
                    { time: "2:0", chord: ["D3", "F3", "A3"], notes: ["F5", "A5", "D6", "C6"] },
                    { time: "3:0", chord: ["G3", "B3", "D4"], notes: ["B5", "D6", "G6", "F6"] }
                ];

                this.loop = new Tone.Part((time, val) => {
                    if (!this.muted) {
                        this.pad.triggerAttackRelease(val.chord, "1m", time);
                        val.notes.forEach((n, idx) => {
                            this.musicBox.triggerAttackRelease(n, "8n", time + idx * 0.28);
                        });
                    }
                }, dreamyNotes);
                this.loop.loop = true;
                this.loop.loopEnd = "4m";

                this.ready = true;
            } catch (e) {
                console.warn("Audio initialization deferred:", e);
            }
        }

        setMuted(muteState) {
            this.muted = muteState;
            if (!this.ready || typeof window.Tone === "undefined") return;
            Tone.Destination.mute = this.muted;
            if (!this.muted && Tone.Transport.state !== "started") {
                Tone.Transport.start();
                this.loop.start(0);
            }
        }

        playSparkle(note = "C6") {
            if (!this.ready || this.muted || typeof window.Tone === "undefined") return;
            try {
                const now = Tone.now();
                this.musicBox.triggerAttackRelease(note, "16n", now);
                this.musicBox.triggerAttackRelease("E6", "16n", now + 0.08);
                this.musicBox.triggerAttackRelease("G6", "8n", now + 0.16);
            } catch (e) {}
        }

        playFireworkBoom() {
            if (!this.ready || this.muted || typeof window.Tone === "undefined") return;
            try {
                const now = Tone.now();
                this.noiseSynth.triggerAttackRelease("8n", now);
                ["C6", "G6", "E6"].forEach((n, i) => {
                    this.musicBox.triggerAttackRelease(n, "32n", now + 0.05 + i * 0.05);
                });
            } catch (e) {}
        }

        handleVisibilityChange(isHidden) {
            if (!this.ready || typeof window.Tone === "undefined") return;
            if (isHidden) {
                Tone.Destination.mute = true;
            } else {
                Tone.Destination.mute = this.muted;
                if (!this.muted && Tone.context.state === "suspended") {
                    Tone.context.resume().catch(() => {});
                }
            }
        }
    }

    return DisneySoundEngine;
})();
