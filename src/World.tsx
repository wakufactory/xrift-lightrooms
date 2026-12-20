import { useEffect, useMemo, type Ref } from 'react'
import { SpawnPoint } from '@xrift/world-components'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { spawnPose } from './runtime/spawn.ts'
import { instanceSeed } from './runtime/seed.ts'
import { residence } from './world/residence/layout.ts'
import { Building, type BakeMode } from './render/Building.tsx'
import { LiveResidence } from './world/residence/LiveResidence.tsx'
import type { RoomEditor } from './world/residence/edits.ts'
import type { Floor } from './compile/rooms.ts'
import type { Vec } from './compile/space.ts'

export interface WorldProps {
  seed?: number
  position?: Vec
  scale?: number
  bakeMode?: BakeMode
  culling?: boolean
  debugRooms?: boolean
  startRoom?: number
  startStair?: number
  initialRooms?: number
  editable?: boolean
  editorRef?: Ref<RoomEditor>
}

export function World({
  initialRooms, editable = true, editorRef,
  seed, position = [0, 0, 0], scale = 1, bakeMode = 'gpu', culling = true, debugRooms = false, startRoom, startStair,
}: WorldProps) {
  const chosen = (seed ?? instanceSeed(window.location.pathname)) >>> 0
  const live = !!(editable || editorRef || initialRooms !== undefined)
  const fixed = useMemo(() => live ? null : residence(chosen), [chosen, live])
  useEffect(() => {
    if (import.meta.env.DEV) console.info('[lightrooms] seed', chosen)
  }, [chosen])
  const renderFloor = (floor: Floor) => <FloorScene floor={floor} bakeMode={bakeMode}
    culling={culling} debugRooms={debugRooms} startRoom={startRoom} startStair={startStair} />
  return <group position={position} scale={scale}>
    <color attach="background" args={['#e3f5ff']} />
    <hemisphereLight args={['#fff7ed', '#cec1ad', 1.7]} />
    {fixed ? renderFloor(fixed) :
      <LiveResidence key={chosen} seed={chosen} count={initialRooms} controls={editable} editorRef={editorRef}>
        {renderFloor}
      </LiveResidence>}
  </group>
}

function FloorScene({ floor, bakeMode, culling, debugRooms, startRoom, startStair }: {
  floor: Floor, bakeMode: BakeMode, culling: boolean, debugRooms: boolean, startRoom?: number, startStair?: number
}) {
  const { position, yaw } = spawnPose(floor, startRoom, startStair)
  // 座標と寸法が変わらない箱は追加や配列の並び替えでも同じRapierハンドルを保つ。
  const colliders = useMemo(() => {
    const counts = new Map<string,number>()
    return floor.colliders.map(({ min,max }) => {
      const key = min.join(',') + '/' + max.join(',')
      const n = counts.get(key) ?? 0
      counts.set(key,n+1)
      return <CuboidCollider key={key+'/'+n}
        position={min.map((x, j) => (x + max[j]) / 2) as Vec}
        args={min.map((x, j) => (max[j] - x) / 2) as Vec} />
    })
  },[floor])
  return <>
    <Building floor={floor} mode={bakeMode} culling={culling} debug={debugRooms} />
    <RigidBody type="fixed" colliders={false} friction={0} restitution={0}>
      {colliders}
      {floor.ramps?.map(({position,halfExtents,angle}) =>
        <CuboidCollider key={'ramp-'+position.join(',')} position={position}
          rotation={[0,0,angle]} args={halfExtents} />)}
    </RigidBody>
    <SpawnPoint position={position} yaw={yaw} />
  </>
}
