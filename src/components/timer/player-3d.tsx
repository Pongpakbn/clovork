"use client"

import type { CSSProperties, ReactNode } from "react"
import Image from "next/image"
import { FastForward, Pause, Play, Rewind, SkipBack, SkipForward } from "lucide-react"

// Free-standing CSS 3D objects for the cassette and vinyl skins: a pocket
// cassette player and a turntable. Built from flat faces placed in 3D space
// (no 3D library, no images except the cover on the record label). The
// objects only reflect the player's state - reels turn, the record spins, the
// tonearm drops - and the buttons that are drawn on them are real controls.

export interface Player3DProps {
  title: string
  cover: string | null
  playing: boolean
  progress: number // 0..1
  position: number // seconds
  onPrevious?: () => void
  onNext?: () => void
  onToggle?: () => void
  onSeekBy?: (seconds: number) => void
}

// Reels and the record turn only while the track plays. They carry the
// motion-ok class: the global reduced-motion rule would otherwise freeze them
// (many Windows setups report "reduce motion"), and a slow turn tied to
// play/pause is the state the user asked for, not decoration that runs on its own.
const spin = (playing: boolean, seconds: number): CSSProperties =>
  ({
    animation: `clovork-spin ${seconds}s linear infinite`,
    animationPlayState: playing ? "running" : "paused",
    "--motion-duration": `${seconds}s`,
  }) as CSSProperties

const BRUSHED =
  "repeating-linear-gradient(0deg, rgba(255,255,255,.2) 0 1px, rgba(0,0,0,.05) 1px 2px), linear-gradient(180deg, #dcdee3, #a9adb6)"

// A face of a box centred on the origin: width x height, moved out along its normal.
function Face({ w, h, transform, style, children }: {
  w: number
  h: number
  transform: string
  style?: CSSProperties
  children?: ReactNode
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: w,
        height: h,
        marginLeft: -w / 2,
        marginTop: -h / 2,
        transform,
        backfaceVisibility: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  )
}

// A small raised key: a cap plus its front wall, lying on the face it is placed on.
function Key({ x, y, w, d, h, color, onClick, label, children }: {
  x: number
  y: number
  w: number
  d: number
  h: number
  color: string
  onClick?: () => void
  label: string
  children: ReactNode
}) {
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: d, transformStyle: "preserve-3d" }}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        onPointerDown={e => e.stopPropagation()}
        onDoubleClick={e => e.stopPropagation()}
        className="absolute inset-0 flex items-center justify-center rounded-[4px] text-[11px] text-white/90"
        style={{
          background: `linear-gradient(180deg, ${color}, #0f0f12)`,
          transform: `translateZ(${h}px)`,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.25)",
          cursor: "pointer",
        }}
      >
        {children}
      </button>
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          top: d,
          width: w,
          height: h,
          background: "linear-gradient(180deg, #08080a, #1d1d22)",
          transformOrigin: "top",
          transform: `translateZ(${h}px) rotateX(-90deg)`,
        }}
      />
    </div>
  )
}

function Reel({ x, y, r, playing }: { x: number; y: number; r: number; playing: boolean }) {
  return (
    <>
      <div className="absolute rounded-full" style={{ left: x - r, top: y - r, width: r * 2, height: r * 2, background: "radial-gradient(circle, #5a4030 0 55%, #3a281c 100%)" }} />
      <div className="motion-ok absolute rounded-full" style={{ left: x - 14, top: y - 14, width: 28, height: 28, background: "#f1ebdc", border: "1px solid #9a9384", ...spin(playing, 2.2) }}>
        {[0, 60, 120, 180, 240, 300].map(a => (
          <span key={a} className="absolute top-0.5 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-[#2b2723]" style={{ transformOrigin: "50% 12px", transform: `translateX(-50%) rotate(${a}deg)` }} />
        ))}
        <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2b2723]" />
      </div>
    </>
  )
}

const W = 300
const H = 186
const D = 58

/** Pocket cassette player: brushed-metal body, cassette in the window, raised keys on top. */
export function CassettePlayer3D({ title, playing, progress, position, onPrevious, onNext, onToggle, onSeekBy }: Player3DProps) {
  const left = 24 - 9 * progress
  const right = 15 + 9 * progress
  const counter = String(Math.floor(position) % 1000).padStart(3, "0")
  return (
    <div className="relative mx-auto h-[300px] w-[400px] select-none" style={{ perspective: 1200 }} role="img" aria-label="Cassette player">
      {/* ground shadow: a flat blob, because a filter would flatten the 3D scene */}
      <div className="absolute left-1/2 top-[78%] h-10 w-[300px] -translate-x-1/2 rounded-[50%] bg-black/45 blur-xl" aria-hidden />
      <div
        className="absolute top-1/2 left-1/2"
        style={{ transformStyle: "preserve-3d", transform: "translate(-50%, -50%) rotateX(-30deg) rotateY(0deg)" }}
      >
        {/* front */}
        <Face w={W} h={H} transform={`translateZ(${D / 2}px)`} style={{ background: BRUSHED, borderRadius: 10, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.25)" }}>
          <div className="absolute top-3 left-5 text-[15px] font-black tracking-tight text-[#2d3036] italic">CLOVORK</div>
          <div className="absolute top-4 left-[108px] text-[7px] tracking-[0.18em] text-[#4a4e57]">POCKET STEREO</div>
          <div className="absolute top-[30px] left-5 text-[9px] font-bold text-[#2d3036]">PS-2</div>
          <div className="absolute top-3.5 right-5 flex gap-px rounded bg-black px-1.5 py-1 font-mono text-[11px] leading-none text-white" aria-label="Tape counter">{counter}</div>
          {/* window with the cassette in it */}
          <div className="absolute top-[48px] left-[22px] h-[106px] w-[256px] overflow-hidden rounded-[10px] bg-[#201d1a] shadow-[inset_0_2px_6px_rgba(0,0,0,.8)]">
            <div className="absolute inset-[6px] rounded-md bg-linear-to-b from-[#d9c9a6] to-[#b9a67e]">
              <div className="absolute inset-x-2 top-1.5 h-9 rounded-sm bg-[#f5efdf]">
                <div className="h-2 rounded-t-sm bg-[#e8702a]" />
                <span className="mt-0.5 block truncate px-1.5 font-serif text-[11px] leading-tight text-[#1f3a5f] italic">{title || "Side A"}</span>
              </div>
              <div className="absolute inset-x-6 bottom-2.5 h-10 rounded-full bg-[#25221f]">
                <Reel x={32} y={20} r={left} playing={playing} />
                <Reel x={168} y={20} r={right} playing={playing} />
                <div className="absolute inset-0 rounded-full bg-linear-to-br from-white/25 to-transparent" />
              </div>
            </div>
            <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/20 via-transparent to-transparent" />
          </div>
          <div className="absolute right-5 bottom-3 left-5 flex items-center justify-between text-[7px] tracking-[0.16em] text-[#c2571a]">
            <span>▲ AUTO REVERSE</span>
            <span className="text-[#4a4e57]">METAL · CrO2 · NORMAL</span>
          </div>
          <div className="absolute right-5 bottom-[26px] left-5 h-px bg-[#c2571a]/70" />
        </Face>
        {/* top: raised keys */}
        <Face w={W} h={D} transform={`rotateX(90deg) translateZ(${H / 2}px)`} style={{ background: "linear-gradient(90deg, #e6e8ec, #b9bcc4)", transformStyle: "preserve-3d", borderRadius: 6 }}>
          <div className="absolute top-2 left-4 h-2 w-9 rounded-full bg-[#2a2c31]/70" aria-hidden />
          <Key x={86} y={14} w={46} d={30} h={playing ? 2 : 8} color="#e8702a" label={playing ? "Pause" : "Play"} onClick={onToggle}>{playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}</Key>
          <Key x={140} y={14} w={46} d={30} h={8} color="#3a3b40" label="Next track" onClick={onNext}><SkipForward className="size-3.5" /></Key>
          <Key x={194} y={14} w={46} d={30} h={8} color="#3a3b40" label="Forward 10 seconds" onClick={() => onSeekBy?.(10)}><FastForward className="size-3.5" /></Key>
          <Key x={32} y={14} w={46} d={30} h={8} color="#3a3b40" label="Previous track" onClick={onPrevious}><SkipBack className="size-3.5" /></Key>
          <Key x={248} y={14} w={40} d={30} h={8} color="#3a3b40" label="Back 10 seconds" onClick={() => onSeekBy?.(-10)}><Rewind className="size-3.5" /></Key>
        </Face>
        {/* right side with the thumb wheel */}
        <Face w={D} h={H} transform={`rotateY(90deg) translateZ(${W / 2}px)`} style={{ background: "linear-gradient(90deg, #a2a6af, #7d818a)", borderRadius: 6 }}>
          <div className="absolute top-[34%] left-[18%] h-[44%] w-[64%] rounded-md bg-[repeating-linear-gradient(0deg,#1d1e22_0_3px,#34353b_3px_6px)] shadow-[0_0_0_2px_rgba(0,0,0,.35)]" aria-hidden />
        </Face>
        {/* the faces nobody sees still close the body */}
        <Face w={W} h={H} transform={`rotateY(180deg) translateZ(${D / 2}px)`} style={{ background: "#8d9099" }} />
        <Face w={D} h={H} transform={`rotateY(-90deg) translateZ(${W / 2}px)`} style={{ background: "#9a9da6" }} />
        <Face w={W} h={D} transform={`rotateX(-90deg) translateZ(${H / 2}px)`} style={{ background: "#6f727b" }} />
      </div>
    </div>
  )
}

const TW = 330
const TD = 250
const TH = 34

/** Turntable: wooden plinth, platter, spinning record with the cover as label, tonearm that drops in. */
export function Turntable3D({ cover, playing, progress, onToggle }: Player3DProps) {
  const arm = playing ? 40 + 9 * progress : -4
  return (
    <div className="relative mx-auto h-[340px] w-[420px] select-none" style={{ perspective: 1300 }} role="img" aria-label="Turntable">
      <div className="absolute left-1/2 top-[80%] h-12 w-[340px] -translate-x-1/2 rounded-[50%] bg-black/45 blur-xl" aria-hidden />
      <div
        className="absolute top-[56%] left-1/2"
        style={{ transformStyle: "preserve-3d", transform: "translate(-50%, -50%) rotateX(-48deg) rotateY(0deg)" }}
      >
        {/* plinth: front and right wood, top deck */}
        <Face w={TW} h={TH} transform={`translateZ(${TD / 2}px)`} style={{ background: "linear-gradient(180deg, #8d5a35, #5a341d)", borderRadius: 4 }} />
        <Face w={TD} h={TH} transform={`rotateY(90deg) translateZ(${TW / 2}px)`} style={{ background: "linear-gradient(180deg, #6f4426, #43271a)" }} />
        <Face w={TW} h={TD} transform={`rotateX(90deg) translateZ(${TH / 2}px)`} style={{ background: "linear-gradient(160deg, #2a2a30, #131316)", transformStyle: "preserve-3d", borderRadius: 6, boxShadow: "inset 0 0 0 5px #6a3f22" }}>
          {/* platter */}
          <div className="absolute rounded-full" style={{ left: 120 - 108, top: 125 - 108, width: 216, height: 216, transform: "translateZ(4px)", background: "radial-gradient(circle, #3c3c42 0 86%, #8a8a94 90%, #4a4a52 100%)", boxShadow: "0 6px 14px rgba(0,0,0,.6)" }} />
          {/* record */}
          <div className="absolute" style={{ left: 120 - 99, top: 125 - 99, width: 198, height: 198, transform: "translateZ(8px)", transformStyle: "preserve-3d" }}>
          <div
            className="motion-ok absolute inset-0 rounded-full"
            style={{
              background:
                "repeating-radial-gradient(circle at center, #0c0c0d 0 1.5px, #19191b 1.5px 3px), conic-gradient(from 30deg, transparent 0 35%, rgba(255,255,255,.18) 50%, transparent 65% 85%, rgba(255,255,255,.1) 92%, transparent)",
              backgroundBlendMode: "overlay",
              ...spin(playing, 3.6),
            }}
          >
            <div className="absolute top-1/2 left-1/2 size-[36%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-zinc-700 ring-2 ring-black/40">
              {cover && <Image src={cover} alt="" fill sizes="72px" unoptimized className="object-cover" />}
            </div>
            <div className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300 ring-1 ring-black/50" />
          </div>
          </div>
          {/* tonearm */}
          <div className="absolute" style={{ left: 290 - 20, top: 50 - 20, width: 40, height: 40, transformStyle: "preserve-3d" }}>
            <div className="absolute inset-0 rounded-full" style={{ transform: "translateZ(12px)", background: "radial-gradient(circle at 35% 30%, #e4e5ea, #7d7e86)", boxShadow: "0 4px 8px rgba(0,0,0,.6)" }} />
            <div
              className="absolute"
              style={{
                left: 20 - 3,
                top: 20,
                width: 6,
                height: 190,
                transformOrigin: "50% 0",
                transform: `translateZ(20px) rotate(${arm}deg)`,
                transition: "transform 0.9s ease-in-out",
                background: "linear-gradient(90deg, #8f9098, #f1f2f5 45%, #8f9098)",
                borderRadius: 3,
                boxShadow: "6px 8px 8px rgba(0,0,0,.45)",
              }}
            >
              <div className="absolute -top-9 left-1/2 size-5 -translate-x-1/2 rounded-full bg-zinc-500 ring-1 ring-black/40" />
              <div className="absolute -bottom-2 left-1/2 h-7 w-4 -translate-x-1/2 rounded-[2px] bg-zinc-800 ring-1 ring-zinc-400" />
            </div>
          </div>
          {/* start / stop */}
          <button
            type="button"
            aria-label={playing ? "Pause" : "Play"}
            onClick={onToggle}
            onPointerDown={e => e.stopPropagation()}
            onDoubleClick={e => e.stopPropagation()}
            className="absolute size-9 rounded-full"
            style={{ left: 262, top: 196, transform: `translateZ(${playing ? 3 : 7}px)`, background: "radial-gradient(circle at 35% 30%, #e05a49, #8e2a1e)", boxShadow: "0 3px 6px rgba(0,0,0,.6)", cursor: "pointer" }}
          />
          <div className="absolute size-1.5 rounded-full" style={{ left: 244, top: 210, transform: "translateZ(2px)", background: playing ? "#ffcf6b" : "#4a3a1a", boxShadow: playing ? "0 0 6px #ffcf6b" : "none" }} />
        </Face>
        <Face w={TW} h={TH} transform={`rotateY(180deg) translateZ(${TD / 2}px)`} style={{ background: "#43271a" }} />
        <Face w={TD} h={TH} transform={`rotateY(-90deg) translateZ(${TW / 2}px)`} style={{ background: "#5a341d" }} />
        <Face w={TW} h={TD} transform={`rotateX(-90deg) translateZ(${TH / 2}px)`} style={{ background: "#2a1810" }} />
        {/* dust cover, hinged at the back and propped open */}
        <div
          className="absolute"
          aria-hidden
          style={{
            left: -TW / 2,
            top: -TH / 2 - 150,
            width: TW,
            height: 150,
            transformOrigin: "50% 100%",
            transform: `translateZ(${-TD / 2}px) rotateX(14deg)`,
            background: "linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,.05))",
            border: "1px solid rgba(255,255,255,.45)",
            borderRadius: 4,
          }}
        />
      </div>
    </div>
  )
}
