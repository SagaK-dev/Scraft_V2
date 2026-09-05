# 全体設計

この文書は最終構成の設計です。Phase 1の実装済み範囲はREADMEとROADMAPで区別します。

## 責務と依存関係

GameがInputManager・Renderer・World・Player・各ゲームシステムを所有します。
UIはゲーム状態を表示し、コマンドを発行します。DOMイベントからワールド配列を直接変更しません。
レジストリと純粋な座標・Noise関数はUIやThree.jsから独立させ、Workerとテストで共有します。

```text
src/
  main.ts
  core/        Game, Renderer, InputManager, FixedStep, Settings, AudioManager
  world/       coordinates, World, Chunk, ChunkManager, WorldGenerator, Noise, BiomeGenerator
  blocks/      BlockRegistry, BlockDefinition
  rendering/   ChunkMesher, TextureAtlas, VoxelRaycast
  player/      PlayerController, PlayerPhysics, PlayerState
  inventory/   Inventory, Stack, InventoryTransactions
  items/       ItemRegistry, ToolDefinition
  crafting/    RecipeRegistry, CraftingManager, FurnaceSystem
  entities/    EntityStore, ItemEntity, Projectile
  mobs/        MobRegistry, SpawnSystem, MobAI
  combat/      CombatSystem, DamageSystem
  save/        SaveManager, SaveSchema, Migrations
  ui/          HUD, InventoryUI, WorldMenu, SettingsUI
  workers/     chunkWorker
tests/
docs/
```

未着手のディレクトリや空関数は先に作らず、各Phaseで実体を追加します。

## チャンク・座標

- 水平16×16、高さ128。保存・生成の単位はこの列チャンク。
- メッシュ更新は16×16×16の垂直セクションに分け、局所編集の負荷を抑える。
- ブロック配列は `Uint16Array(16 * 16 * 128)`（64 KiB/列）。
- インデックスは `x + 16 * (z + 16 * y)`。xが最内側。
- `chunkX = floor(worldX / 16)`、`localX = floor(worldX) - chunkX * 16`。
- 高さ範囲は0〜127。y<0は不可侵の床、y>=128は空気として扱う設計。
- 水平方向は整数座標。遠距離のGPU精度低下にはレンダリング原点の移動で対応する。
  「数学的な無限」は保証せず、実装時に安全な座標範囲を定める。
- データ・生成ジョブ・GPUメッシュに世代番号を付け、古いWorker結果を破棄する。
- 境界編集時は該当セクションと共有面を持つ隣接セクションをdirty化する。
- 未ロードの隣接面は暫定描画し、ロード/アンロード時に両側を再構築する。
- 描画距離8の正方形なら289列、ブロック配列だけで約18.1 MiB。
  メッシュ等は別であり、この計算を総メモリや性能保証にしない。

## ワールド形式とBlockデータ

`World`はseed、generatorVersion、Map<chunkKey, Chunk>、変更差分、EntityStoreを持ちます。
Chunkは座標、blocks、revision、dirty sections、更新待ち状態を持ちます。

BlockDefinitionの設計:

| フィールド | 型・用途 |
|---|---|
| id | uint16相当、0は空気。既存IDは再利用しない |
| name | 内部識別子と表示名を分離 |
| solid / opaque | 衝突と遮蔽を別々に判断 |
| renderLayer | opaque / cutout / transparent |
| atlasFaces | 上下面・側面のアトラス番号 |
| hardness | 破壊時間の基礎値 |
| tool / tier | 適正ツール・必要ランク |
| drops | アイテムIDと数量のルール |
| lightEmission | 0〜15 |

最初に空気、草地、土、石、砂、砂利、原木、葉、水、各鉱石、作業台、かまど、
チェスト、松明、ガラス、板材を登録します。ブロック定義とアイテムスタックは分離します。

## 地形生成・レンダリング

Seedから決定的な2D FBM、温度・湿度Noise、3D洞窟Noiseを生成します。
世界座標でNoiseを評価し、チャンクの生成順に依存させません。
樹木や鉱脈の境界越えは近傍の決定的な配置元から評価します。
平原・森林・砂漠・山岳・雪原・海洋を最低構成とし、川・湖・浜を地形と水位から導きます。

ブロック毎のMeshは作りません。セクション毎に非表示面を除去し、材質・光量・向きが一致する
面をGreedy Meshingでまとめます。元のピクセル絵はオリジナルのTexture Atlas。
結合面での反復UVとAtlasのにじみを処理し、水などの半透明面は別描画します。
Frustum Cullingを有効化。Workerで生成/メッシュ構築、転送可能ArrayBufferを使い、
メインスレッドへのGPUアップロード量をフレーム毎に制限します。

近いチャンクを優先し、距離外は解放、再利用キャッシュは件数・バイト数で上限を設けます。
MaterialとTextureは共有し、メッシュのアンロードではGeometryを解放、共有資源はWorld終了時に解放します。
LODと16〜24チャンク表示は計測後の追加。SharedArrayBuffer/WASMは初期の必須条件にしません。

## Entityシステム

EntityStoreで一意ID、種別、位置、前フレーム位置、速度、AABB、体力などを管理します。
追加・削除は更新後にまとめて適用し、反復中の配列変更を避けます。
近傍検索には水平空間ハッシュ。MobはAIを低頻度で更新し物理は60Hz。
アイテム回収・クラフト・チェスト操作はトランザクションで数量保存を検証します。
死亡ドロップ→元インベントリ消去→リスポーンを一回の状態遷移にします。
投射物は前位置から現位置までスイープ判定し、攻撃の無敵時間はゲーム内時間で管理します。
重複生成防止のIDとチャンク別スポーン上限を持ち、遠距離Entityは休止/永続化します。

## プレイヤー・物理

足元位置＋幅0.6/高さ1.8を初期AABB設計とします。視点高さと衝突高さは分離。
速度とdtから細分化して軸別衝突を解き、未生成チャンクには進入させません。
ジャンプ・段差・しゃがみ時の天井・水中・落下ダメージをPhase 4以降のテストで確認します。
RaycastはVoxel DDAで到達面の法線も返し、設置時にはプレイヤーAABBとの重なりを拒否します。

## セーブ方式

IndexedDBのworlds / chunkEdits / containers / entitiesストアに、同一トランザクションで
ワールドメタデータと更新分を保存します。

- worlds: worldId、schemaVersion、generatorVersion、seed、名前、最終保存、ゲーム時刻、
  プレイヤー位置/HP/満腹度/インベントリ/装備、リスポーン地点。
- chunkEdits: worldId＋chunk座標をキー、index→blockIdの変更差分。
  元の生成結果と同じになった差分は除去。未編集の全ブロックは保存しない。
- containers: worldId＋ブロック座標、チェストのスロット/かまどの入力・燃料・出力・進捗。
- entities: 永続化が必要なEntityとドロップ。重複IDを拒否。
- 生成器のバージョンを固定し、将来のNoise変更で既存ワールドが変形しないようにする。
- 定期保存・明示保存・メニュー退出前に保存。unload時だけの非同期保存に依存しない。
- 容量超過・破損・将来バージョンでは既存レコードを消さずエラーを提示。
  最終正常スナップショットと移行テストを用意する。
- 複数ワールドを独立管理。削除は対象worldIdのみ、確認画面を経由。
- 同一ワールドの複数タブ編集はロックし、保存競合を防ぐ。

設定だけをlocalStorageに保存します（Phase 1実装済み）。

## ゲームループ

requestAnimationFrameで入力のマウス差分取得→固定更新→補間描画→間引いたHUD更新。
FixedStepは1/60秒、1フレームの蓄積上限0.1秒でスパイラルを防ぎます。
タブ非表示/Pointer Lock解除時は更新停止、入力と蓄積を消去。
物理・戦闘は固定更新、AIは低頻度、Workerの結果反映は予算付き。
セーブはシミュレーションと整合するスナップショットを非同期書き込みします。
描画前の位置補間は物理位置を書き換えません。
