# lightrooms で部屋を作るガイド

[README](../README.md) · [内部処理](internals.md)

各部屋の入口から家具・照明・広さを選べる。新しい家具や照明を候補に加える場合は、`src/world/residence/` の定義を編集してビルドする。

| 目的 | 読むところ |
|---|---|
| 歩きながら部屋を変える、増築する | [1. 入口の操作](#live) |
| 部屋の寸法や使える家具を調べる | [2. 寸法と組み合わせ](#sizes) |
| 家具の形や配置を変える | [3. 家具を置く](#furniture) |
| 窓や照明を作る | [4. 照明と窓](#lighting) |
| 選べる家具や照明を増やす | [5. 抽選と編集の候補を増やす](#random) |
| イベントから部屋を操作する | [6. 編集 API](#api) |
| 歩行や影の問題を調べる | [7. 公開前の確認](#check) |

<a id="live"></a>
## 1. 入口の操作

新しいインスタンスでは **1階の12室** から始まる。入室すると1階の廊下の端から奥を向いている。編集は初めから有効で、同じインスタンスにいる参加者にも変更が反映される。

1. 廊下から、変えたい部屋の番号札に近づいてそちらを向く。近くの1室にだけボタンが現れる。
2. 「照明を変更」「家具を変更」「広さを変更」のいずれかを押す。押すたびに次の候補に切り替わる。新しい照明が仕上がるまで、部屋は一時的に均一な明るさで表示される。
3. 増築するには最後の部屋へ行く。最初は **12号室にだけ「＋ 13号室」** が出る。押すと廊下の奥に折り返し階段ができ、2階の13号室へ上がれる。次の「＋ 14号室」は13号室に移る。25号室で3階、37号室で4階ができ、48号室で「追加上限」となる。

「使用中」と出たら、自分を含めて室内と入口付近から人が離れてから操作する。他の参加者の位置がまだ分からない場合にも変更を見送る。変更はインスタンス単位で、別のインスタンスへは持ち越さない。

<a id="sizes"></a>
## 2. 寸法と組み合わせ

室内幅はすべて6.9 m、入口の幅は3.4 m。「広さを変更」は下表の奥行きと天井高をセットで切り替える。家具の寸法は共通で、奥行きに合わせて置く位置が変わる。

初期12室の内訳はシードによって変わる。表の室数は、広さを編集せずに24室まで増築した場合の合計。

| 種類 | `type` | 奥行き | 天井高 | 入口高 | 24室時の内訳 |
|---|---|---:|---:|---:|---:|
| 小部屋 | `compact` | 4.5 m | 2.6 m | 2.3 m | 4室 |
| 標準 | `standard` | 6.8 m | 3.6 m | 2.85 m | 8室 |
| 奥長 | `long` | 10 m | 3.2 m | 2.85 m | 6室 |
| 高天井 | `tall` | 8 m | 5.5 m | 2.85 m | 4室 |
| 吹き抜け | `atrium` | 12 m | 8 m | 2.85 m | 2室 |

[plan.ts](../src/world/residence/plan.ts) の `sizes` が寸法、`compactItems` が小部屋に置ける家具を決める。小部屋では家具の候補が5種類に絞られる。対応外の家具を使っているときは、広さの候補から小部屋が外れる。

| 分類 | 登録キー |
|---|---|
| 全寸法に対応する家具 | `lounge`、`dining`、`bedroom`、`studio`、`stereo` |
| 小部屋以外に対応する家具 | `library`、`piano`、`gallery`、`garden`、`tea` |
| 照明 | `daylight`、`pendant`、`track`、`sunset`、`split`、`canopy`、`sconces`、`parallel`、`cascade`、`border` |

<a id="furniture"></a>
## 3. 家具を置く

### 展示室にベンチを置く

[サムネイル](../public/thumbnail.jpg) の展示室は `gallery` と `cascade` の組み合わせ。[furniture.ts](../src/world/residence/furniture.ts) の `gallery({ box, print, fabric, cylinder, sphere, triangle })` の本体に次を追記すると、`gallery` を使うすべての部屋にベンチが加わる。

```ts
// 展示台の奥、版画の手前に、座面の高さが0.46 mのベンチを置く。
box(0, 4.82, 0.36, 1.65, 0.44, 0.10, fabric)
for (const x of [-0.64, 0.64]) {
  cylinder(x, 4.82, 0, 0.07, 0.36, walnut, solid)
}
```

座面の箱には既定で衝突と影が付く。円柱の脚には `solid` で両方を指定する。この例は固定の家具で、着席操作は含まない。

### 座標の読み方

入口の中央に立ち、室内を向いたときの右と奥を正とする。単位はm。室内用の関数と低水準の `Builder` では引数の順番が違う。

```text
              奥壁  d = depth
      ┌────────────────────────┐
      │          ↑ +d          │
      │          │             │
      │   −x ←───┼───→ +x      │
      │                        │
      └────────      ──────────┘
              入口  d = 0
                廊下
```

| 層 | 座標 | 何が自動で行われるか |
|---|---|---|
| `furnish()` の家具 | `(右, 奥, 高さ)` | 左右反転と移動量 `dx, dz`、廊下の両側への向き変換 |
| [interior()](../src/world/residence/interior.ts) の `point` と `box` | `(右, 奥, 高さ)` | 入口位置と向きだけを変換。壁沿いの器具に使う |
| [Builder](../src/compile/space.ts) | `[X, Y, Z]` | 建物ローカルの座標をそのまま使う。Yが高さ |

`point(x, d, y)` の結果は `[center - side*x, y, entry + side*d]`。家具ではその前に `x = dx + x*mirror`、`d = dz + d` が適用される。位置補正を手作業で二重に加えない。

### 家具用の関数早見表

次は [furnish()](../src/world/residence/furniture.ts) の戻り値にある関数。使う名前を各セットの引数に加える。`x, d` は水平面上の中心。色は `'#b56041'` のように指定する。

| 関数 | 基準点・オプション |
|---|---|
| `box(x, d, y, 幅, 奥行き, 高さ, 色, options)` | yは底面。既定で衝突と影が有効。`sides` で表示する面だけを絞れる |
| `sphere(x, d, y, 半径, 色, options)` | yは中心。楕円体の半径配列は建物軸の `[左右, 上下, 奥行き]` |
| `cylinder(x, d, y, 半径, 高さ, 色, options)` | yは底面。`{ top: 0.08 }` は上面半径を0.08 mにする |
| `disc(x, d, y, 半径, 色, front)` | 片面。既定は上向き、`true` で入口向き |
| `triangle(a, b, c, 色)` | 各点を `[右, 奥, 高さ]` で渡す。正面から見て反時計回り。左右反転時の頂点順は自動補正 |
| `table(x, d, 幅, 奥行き, 天板上面の高さ, 色)` | 天板と脚をまとめて作る |
| `chair(x, d, direction)` | 背もたれは既定で奥側、−1で手前側 |
| `plant(x, d, h)` | 葉はhより上まで広がる。天井と照明を確認する |

**見た目、衝突、影を決める。** `collision` は移動を止め、`shadow` は直射光とAOを遮る。球と円柱はどちらも既定で無効。衝突を付けると外接箱、影を付けると曲面を使う。円盤と三角形は受光面だけを作る。

- テーブルや大きい展示物には `{ collision: true, shadow: true }` を使う。`furniture.ts` の `solid` がこの設定。
- 小さな飾りには `trim`、影だけ必要なら `{ collision: false, shadow: true }`。細いパーツをすべてコライダーにすると歩行を妨げやすい。
- 発光面用の `glow` は `finish: 'unlit'`、衝突・遮蔽なし。[interior.ts](../src/world/residence/interior.ts) から必要な定数をインポートする。

<a id="lighting"></a>
## 4. 照明と窓

[lighting.ts](../src/world/residence/lighting.ts) の `lighting` が各照明の器具と光源を作る。器具の発光面だけでは周囲は明るくならない。下表の関数で光源を置く。

| 関数 | 置き方と注意点 |
|---|---|
| `pendant(x, at, level, 幅, power)` | 吊り具、発光部、点光源をまとめて作る。標準室での奥行きと高さを渡し、内部で補正する |
| `strip(x, d, 幅, 奥行き, 色, power)` | 天井に下向きの線状灯を作る。位置dと奥行きは実寸。例は `parallel` |
| `spot(x, d, target, power)` | 天井のスポット。照射先は `point(右, 奥, 高さ)` で建物座標に変換する |
| `bulb(x, d, y, power)` | 点光源のみ。光る器具を見せる場合は `glow` の形状も作る |

- 天井に固定するものは `height`、奥壁に沿うものは `depth` を使う。奥行きの比率を使う場合は `scale = depth / 6.8`。`pendant` は内部で比率を掛けるので、呼び出し側は標準値を渡す。
- 各照明セットは最低1つの光源を登録する。[layout.ts](../src/world/residence/layout.ts) が最初の光を廊下にも渡す。器具に影を付ける場合は、光源が遮蔽物の内側に埋まらないようにする。
- 窓は `fixtures(room, wall, true)` で奥壁に穴を開け、`lighting.daylight` がガラスの衝突、窓枠、発光面、窓光、太陽を加える。現行の `makeRoom` は照明キーが `daylight` のときだけ穴を開ける。窓の種類を増やす場合はこの条件も更新する。ガラスは `b.solid(min, max, true, false)` で人だけを止める。

<a id="random"></a>
## 5. 抽選と編集の候補を増やす

例として、花器とカップを置いたテーブルと、吊り灯2灯を追加する。家具と照明は別々に選べる。既存の `pendant` はそのまま使える。

**手順1**　[furniture.ts](../src/world/residence/furniture.ts) の `export const furniture = {` の中に次を追加する。

```ts
ceramics({ table, vase, cup, fabric }) {
  table(0, 4.4, 2.4, 0.85, 0.82)
  vase(-0.58, 4.4, 0.82)
  cup(0.42, 4.35, 0.82, fabric)
},
```

**手順2**　[lighting.ts](../src/world/residence/lighting.ts) の `export const lighting = {` の中に追加する。

```ts
twin({ pendant }) {
  for (const x of [-1.15, 1.15]) {
    pendant(x, 3.34, 2.47, 0.48, [6.5, 3.5, 1.65])
  }
},
```

**手順3**　[plan.ts](../src/world/residence/plan.ts) と [RoomControls.tsx](../src/world/residence/RoomControls.tsx) は、登録オブジェクトのキーから候補を作る。追加した `ceramics` と `twin` が編集ボタンで選べることを確認する。小部屋への対応は別途 `compactItems` で指定する。既存のキー名や登録順を変えると、同じシードから得られる配置や共有済みの編集値に影響する。

### 寸法や壁を変えるとき

- **通路**　箱の手前端は `d + dz − 奥行き/2`。左右は `abs(dx + x*mirror) + 幅/2` が室内半幅3.45 mに収まるか確認する。小部屋では入口から家具までの距離、背の高い小物と吊り灯の間隔も確認する。
- **階高**　各階の12室は同じ平面範囲に置かれる。家具や照明のレシピでは、上階でも床をY=0として作る。階ごとの高さはコンパイル時に自動で加算する。部屋の天井高を8 mより高くする場合は、[stairs.ts](../src/world/residence/stairs.ts) の `storeyHeight` も天井高に上下のスラブ計0.4 mを加えた値以上にし、段数や歩行勾配を確認する。
- **壁と開口**　[layout.ts](../src/world/residence/layout.ts) の `makeRoom()` で、壁の穴、通路の床、衝突判定、可視判定用の `Portal` を同じ位置にそろえる。[壁の分割](../src/compile/walls.ts)では `offset` は壁中央からの変位、`bottom` は床からの高さ。`fixtures()` が奥壁を作るので、同じ位置に壁を重ねない。
- **ライトマップ**　奥行きや高さを増やす場合は `flexibleDensity` の対象と [照明の補正](../src/world/residence/lighting.ts) も見直す。大きな部屋では壁と天井の密度を下げ、床と家具の精細さを保つ。

<a id="api"></a>
## 6. 編集 API

[RoomControls](../src/world/residence/RoomControls.tsx) は [LiveResidence](../src/world/residence/LiveResidence.tsx) が作る `RoomEditor` を使う。外部コンポーネントからも、`useRef<RoomEditor>(null)` で作った参照を [World](../src/World.tsx) の `editorRef` に渡して、同じ操作を呼び出せる。`RoomEditor` と `RoomPatch` の型は [index.tsx](../src/index.tsx) が公開している。

| 呼び出し | 動作 |
|---|---|
| `editor.current?.count` | 現在の部屋数。廊下を含まない |
| `editor.current?.add()` | 次の番号にシードから決めた部屋を追加 |
| `editor.current?.change(2, { lamp: 'daylight' })` | 2号室を窓付きの照明に変更 |
| `editor.current?.change(2, { type: 'atrium', item: 'tea', wall: '#ccd9cb', fabric: '#387570' })` | 複数項目を一度に変更。指定していない項目は維持 |

`add` と `change` は `ok`（更新受付）、`occupied`（使用中）、`limit`（上限）、`invalid`（指定や組み合わせの誤り）を返す。`ok` の時点ではベイクが完了していない場合がある。色は6桁の16進数。種類のキーは [plan.ts](../src/world/residence/plan.ts)、[furniture.ts](../src/world/residence/furniture.ts)、[lighting.ts](../src/world/residence/lighting.ts) を参照。共有方法と更新範囲は[内部処理](internals.md#live)に記載している。

<a id="check"></a>
## 7. 公開前の確認

1. [README の起動手順](../README.md)で開き、入口を通って奥まで往復する。廊下の左右、標準室と小部屋、上下階で、家具の向きや衝突判定を確認する。
2. 照明と広さを切り替えて、ベイク完了後の接地影や窓枠の影を見る。隣室から戻ったときにも、壁や番号札が消えたり重なったりしないことを確かめる。
3. 12号室から13号室を追加する。新しい階段を上り、次の追加ボタンが13号室だけに出ることを確認する。
4. `npm run build` で型検査とビルドを行う。VR では両眼での入口の見え方と、ベイク中の歩きやすさも実機で確認する。

### 症状から調べる箇所

| 症状 | 最初に確認すること |
|---|---|
| 入口が見えるのに通れない | 開口を横切る `solid`、家具の外接箱、`wall` の `bottom` と幅。ポータルは衝突を取り除かない |
| 入ると壁や床が消える | 区画の `bounds`、面の所属、法線、開口の `axis / sign`。反対側の廊下でも試す |
| 照明器具だけ明るい | `unlit` と光源が両方あるか、光源を器具の遮蔽箱に入れていないか |
| 家具が浮いて見える | `box` と `cylinder` の底面、`sphere` の中心、`shadow`、床までの距離 |
| 壁の影が粗い | ベイクが完了したか、壁の `flexibleDensity` と面積、不要な裏面がライトマップを占有していないか |
| 境界で壁がちらつく | [廊下と階段室の境界](internals.md#boundaries)で表示面の端をそろえる。開発時の [重なり検査](../src/compile/overlaps.ts) では `[lightrooms] overlapping faces` の `a` と `b` が該当する区画と面を示す |
| GPU ベイクが CPU に切り替わる | [区画ごとの上限](internals.md#cost)と照明のサンプル数、影を作る家具の数を確認する |
| 追加ボタンが見つからない | 廊下から最後の部屋の番号札を見る。48号室は上限表示になる |
