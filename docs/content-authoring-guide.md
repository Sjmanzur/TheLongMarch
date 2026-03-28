# Guia De Authoring De Contenido

Guia practica para agregar, quitar o modificar contenido del juego sin romper el flujo existente.

Esta guia asume que no conoces el codebase.

## Antes De Tocar Nada

1. Lee primero:
   - `docs/project-overview.md`
   - `docs/game-design.md`
   - `docs/technical-design.md`
   - `docs/change-log.md`
   - `docs/open-questions.md`
   - `TESTING.md`
   - `README.md`
2. Decide si el cambio es:
   - `solo data`
   - `data + runtime`
3. Si puedes expresar el cambio con un campo que ya existe, no abras un sistema nuevo.
4. Si agregas una mecanica nueva, documenta:
   - que archivo nuevo la define
   - que sistema la consume
   - como se persiste
   - como se testea

## Si Quieres Cambiar X, Mira Primero Y

| Quieres cambiar | Mira primero |
| --- | --- |
| Base compartida nueva o stats base | `data/unitDefinitions.js` |
| Equipamiento inicial de una unidad | `data/itemDefinitions.js`, `src/appProfile.js`, `src/equipment.js` |
| Item nuevo | `data/itemDefinitions.js` |
| Skill activa o pasiva de run | `data/runUpgrades.js`, `src/runProgression.js` |
| Pasiva de unidad | `data/unitPassiveAbilities.js`, `src/unitPassiveProgression.js` |
| Economia base, oro, costos, desbloqueos | `data/gameConfig.js`, `data/campEconomy.js` |
| Upgrades del campamento | `data/campUpgrades.js`, `src/campState.js`, `src/factionBonuses.js` |
| Nodos de campania | `data/campaignNodeDefinitions.js`, `src/campaignState.js` |
| Eventos de nodos | `data/campaignEventDefinitions.js`, `src/appProfile.js`, `src/appController.js` |
| Regiones de campania | `data/campaignRegionDefinitions.js`, `src/campaignState.js` |
| Que el enemigo entienda contenido nuevo | `aiTags` en data, `data/enemyAiProfiles.js`, `src/enemyAi.js` |
| Visuales de iconos de skills/items | `data/runUpgrades.js`, `data/itemDefinitions.js`, `src/contentVisuals.js` |

## Mapa Del Contenido

### Archivos Dueno De Datos

- `data/unitDefinitions.js`
  - bases compartidas del jugador
  - espejos runtime del enemigo generados desde esas mismas bases
  - stats base inmutables
  - faction
  - `definitionType`
  - `defaultBuildRole` para fallback del enemigo
  - costo, reward, color
  - `aiTags`
- `data/itemDefinitions.js`
  - items
  - slots
  - starter equipment
  - iconos de items
  - precios y chance de aparicion
- `data/runUpgrades.js`
  - skills activas de run
  - skills pasivas de run
  - skill pool inicial
  - iconos de skills
- `data/unitPassiveAbilities.js`
  - pasivas de unidad
  - restricciones por rol
- `data/campUpgrades.js`
  - upgrades del campamento
- `data/gameConfig.js`
  - numeros genericos de balance
  - economia
  - progression pacing
  - campaign pacing
  - enemy regional pacing
  - AI thresholds
- `data/campaignNodeDefinitions.js`
  - tipos de nodo y copy visible al jugador
- `data/campaignEventDefinitions.js`
  - eventos authored
  - resultados aleatorios instantaneos
- `data/campaignRegionDefinitions.js`
  - regiones
  - themes
  - `strategyTags`
  - `enemyPlanning`
  - distribucion de nodos
  - reward scaling
  - commander weighting
- `data/enemyAiProfiles.js`
  - personalidad del enemigo
  - pesos de decisiones
  - preferencias de `buildRole` por commander
  - `regionalPlanning` por commander

### Archivos Que Leen Y Aplican Datos

- `src/appProfile.js`
  - persistencia
  - reward flow
  - training
  - market
  - equipamiento inicial
  - enemy regional respec
  - efectos de eventos
- `src/campaignState.js`
  - genera y avanza la ruta
  - crea payloads de nodos
- `src/enemyBattleRoster.js`
  - traduce slots/builds enemigos persistidos a definiciones de batalla reales
  - les da ids runtime unicos para spawn, cooldowns y debug
- `src/runProgression.js`
  - XP de run
  - elecciones de upgrades
  - bonus pasivos de run
- `src/unitPassiveProgression.js`
  - elecciones de pasivas de unidad
  - pasivas enemigas espejadas
- `src/equipment.js`
  - validacion de equipamiento
  - resumen de modifiers
  - reward pool
- `src/campState.js`
  - repairs
  - camp upgrades
- `src/enemyAi.js`
  - como el enemigo valora skills, items, units, upgrades y decisiones
- `src/appController.js`
  - flujo de modals y UI
  - resolucion de nodos y eventos en camp
- `src/game/systems/*`
  - aplicacion real de stats en batalla

## Que Es Solo Data Y Que Requiere Runtime

### Solo Data

Estos cambios normalmente no requieren tocar logica:

- cambiar costo, HP, damage, cooldown o range de una base/unidad
- cambiar `offerChance` o `marketPrice` de un item
- cambiar `aiTags`
- cambiar copy, labels o descripciones
- cambiar costos de upgrades
- cambiar cantidades de oro, XP y pacing ya soportadas por `gameConfig`
- agregar un item que use modifiers ya existentes
- agregar una skill o pasiva que use un `type` ya existente
- agregar eventos que usen efectos ya existentes

### Data + Runtime

Estos cambios casi seguro requieren codigo:

- nueva stat que hoy no exista
- nuevo tipo de skill activa
- nuevo tipo de pasiva de run o unidad
- nuevo efecto de evento
- nuevo tipo de nodo
- nuevo slot de equipamiento
- nueva mecanica que deba persistirse

Cuando pase eso, normalmente debes tocar:

- el archivo `data/*` donde se define el contenido
- el helper que lo resuelve
- el sistema runtime que lo aplica
- UI/tooltips si la nueva mecanica necesita mostrarse
- docs y `TESTING.md`

## Agregar, Modificar O Quitar Una Base Compartida

### Archivo Principal

- `data/unitDefinitions.js`

### Regla Importante Del Modelo Actual

- El jugador ya no se modela como clases cerradas tipo `Militia` o `Archer`.
- El jugador parte de bases simples, hoy:
  - `melee-base`
  - `ranged-base`
- La identidad final del slot del jugador sale de:
  - base
  - atributos
  - arma equipada
  - resto del equipamiento
  - pasivas de unidad
  - bonuses de run
  - bonuses del campamento
- El enemigo ahora parte de esas mismas bases compartidas, pero mantiene ids runtime propios para no mezclar facciones en mapas de batalla, cooldowns, logs y harness:
  - `enemy-melee-base`
  - `enemy-ranged-base`
- Pero ahora cada commander tambien mantiene slots/builds enemigos persistentes durante la region actual.
- Y al entrar una region nueva, el nuevo commander hace un respec oculto completo de:
  - run upgrades
  - skill equipada
  - oro
  - camp upgrades
  - builds
  - gear inicial regional
- Y la batalla ya no spawnea desde un roster abstracto compartido: spawnea desde esos slots/builds regionales reales.
- Esos slots enemigos pueden guardar:
  - `buildRole`
  - atributos
  - pasivas de unidad
  - equipamiento
  - owner regional del commander
- En runtime, `src/enemyBattleRoster.js` transforma cada slot enemigo en una definicion de batalla con:
  - id unico de spawn/cooldown
  - `sourceDefinitionId` para recordar la base compartida de origen
  - label legible para debug, replay y harness

### Campos Obligatorios

- `id`
- `name`
- `faction`
- `definitionType`
- `cost`
- `reward`
- `cooldown`
- `maxHp`
- `moveSpeed`
- `attackDamage`
- `attackRange`
- `attackInterval`
- `color`

### Campos Opcionales

- `aiTags`
- `defaultBuildRole`

### Quien Lee Estos Datos

- `src/appProfile.js`
  - para asignar bases del jugador a slots
  - para migrar ids viejos del jugador
- `src/game/scene/BattleScene.js`
  - para bootear el roster de batalla
- `src/enemyAi.js`
  - para valorar composiciones y builds
- `src/unitPassiveProgression.js`
  - para detectar si una unidad es melee o ranged

### Ejemplo: agregar una base compartida

```js
{
  id: "polearm-base",
  name: "Polearm Base",
  faction: "player",
  definitionType: "player-base",
  aiTags: ["frontline", "antiArmor", "tempo"],
  cost: 24,
  reward: 12,
  cooldown: 1.8,
  maxHp: 72,
  moveSpeed: 44,
  attackDamage: 13,
  attackRange: 34,
  attackInterval: 1.05,
  color: 0x87c7ff
}
```

### Importante: ya no se authoran "clases enemigas" nuevas a mano

En el modelo actual, si agregas una base compartida nueva al bloque del jugador, el espejo enemigo se genera automaticamente desde esa misma base.

No deberias agregar a mano una definicion enemiga cerrada del estilo viejo.

### Ejemplo: resultado runtime aproximado del espejo enemigo

```js
{
  id: "enemy-polearm-base",
  name: "Polearm Base",
  faction: "enemy",
  definitionType: "enemy-base",
  sharedBaseDefinitionId: "polearm-base",
  aiTags: ["frontline", "antiArmor", "tempo"],
  cost: 22,
  reward: 12,
  cooldown: 2,
  maxHp: 64,
  moveSpeed: 48,
  attackDamage: 14,
  attackRange: 24,
  attackInterval: 1.0,
  color: 0xff8d74
}
```

### Si La Base Nueva Debe Aparecer En Slots Del Jugador

Revisa tambien:

- `src/appProfile.js`
  - flujo de `unlockUnitSlot`
  - si la base puede ser elegida en los slots aleatorios
- `data/itemDefinitions.js`
  - starter weapon de la base

Hoy los slots desbloqueados del jugador eligen entre las bases disponibles del jugador, no entre clases cerradas.
Ademas, el slot nuevo ya no entra siempre en Rank 1: ahora se pone al dia con el menor rank actualmente desbloqueado, recibe los puntos de atributo correspondientes y cola cualquier passive choice que ese rank implique.

### Si Quieres Quitar Una Base

1. Quitala de `data/unitDefinitions.js`.
2. Revisa saves existentes:
   - `src/appProfile.js` puede necesitar migracion o fallback.
   - si estas quitando una base vieja del jugador, revisa tambien `migrateLegacyPlayerUnitBaseId`.
3. Revisa starter gear:
   - `playerStarterEquipmentByUnitId`
   - `enemyStarterEquipmentByUnitId`
4. Revisa tests/manual QA de spawns y unlocks.

### Verificacion Manual

1. Abre camp.
2. Asegurate de que la unidad aparezca donde corresponde.
3. Inicia batalla.
4. Confirma costo, cooldown, rol y stats visibles.
5. Si la base puede ser asignada por unlock, desbloquea un slot y confirma que entra limpia con starter gear valido.

## Definir Los Stats Default De Una Unidad Nueva

### Archivo Principal

- `data/unitDefinitions.js`

### Stat Base

Los stats base van en la base compartida. El espejo runtime enemigo hereda esos stats salvo presentation overrides puntuales como color, reward o id:

- `maxHp`
- `moveSpeed`
- `attackDamage`
- `attackRange`
- `attackInterval`
- `cost`
- `cooldown`

### Stat Inicial Del Slot

Los slots agregan progreso despues:

- rank
- atributos
- pasivas
- equipamiento

Eso no se define en `unitDefinitions.js`, sino que lo maneja:

- `src/appProfile.js`
- `src/unitPassiveProgression.js`
- `src/equipment.js`

### Importante

No metas atributos de slot dentro de la definicion de base/unidad.

La base define el arquetipo.
El slot define la progresion persistente.

## Cambiar Oro, Recursos, Economia Base Y Valores Genericos

### Archivo Principal

- `data/gameConfig.js`

### Lectores Principales

- `data/campEconomy.js`
- `data/matchRules.js`
- `src/runProgression.js`
- `src/campState.js`
- `src/campaignState.js`
- `src/enemyAi.js`

### Ejemplos De Cosas Que Se Cambian Aqui

- supply inicial
- supply maximo
- tick de income
- escalado del income por `missionStage`
- cooldown inicial de skills al empezar la batalla
- reward de supply por kill segun gear y rank
- oro por victoria
- oro por kills
- reward fallback de level up
- XP de rank
- cantidad de choices
- costos de unlocks
- costo base de training
- costo real de `full repair`
- maximos de campaign
- thresholds de AI

### Ejemplo

```js
export const economyBalance = {
  itemSellPriceFactor: 0.5,
  victoryGold: {
    baseMissionGold: 4,
    missionGoldPerStage: 2,
    killGoldDivisor: 2,
    sparedResourceGoldDivisor: 25,
    rareKillGoldChance: 0.05,
    rareKillGoldAmount: 1
  }
};
```

### Regla

Si un numero es generico y reusable, primero intenta ponerlo en `data/gameConfig.js`.

Nota practica:

- el market ya no se rellena solo por comprar o por ganar una batalla
- el stock se rerrollea al entrar a cada visita de market
- el income de batalla ahora puede escalar por progreso del campaign

## Cambiar Equipamiento Inicial Del Jugador Y Del Enemigo

### Archivo Principal

- `data/itemDefinitions.js`

### Tablas Que Mandan

- `playerStarterEquipmentByUnitId`
- `enemyStarterEquipmentByUnitId`

### Regla Importante

Ambas tablas se indexan por el id de la base compartida, por ejemplo:

- `melee-base`
- `ranged-base`

No se indexan por ids runtime enemigos como `enemy-melee-base`.

En la primera batalla de una run nueva, el enemigo solo usa este starter gear. Sus rewards, compras y upgrades empiezan a alterar el equipamiento recien despues de resolver esa pelea inicial.

### Quien Lee Esto

- `src/equipment.js`
- `src/appProfile.js`

### Ejemplo

```js
export const playerStarterEquipmentByUnitId = {
  "melee-base": ["club"],
  "ranged-base": ["throwing-stone"]
};
```

### Si Agregas Una Unidad Nueva

No olvides agregar su starter gear aca. Si no lo haces:

- el slot puede salir sin arma
- la sanitizacion intentara repararlo
- el resultado puede no ser el deseado

### Verificacion Manual

1. Inicia una run nueva.
2. Confirma el arma inicial de `Unit 1` y `Unit 2`.
3. Si agregaste una base nueva del jugador, desbloquea el slot correspondiente o forzalo via save/debug.
4. Abre el unit sheet y confirma que el arma inicial exista.

## Agregar, Modificar O Quitar Items

### Archivo Principal

- `data/itemDefinitions.js`

### Campos Obligatorios Minimos

- `id`
- `name`
- `iconLabel`
- `slot`
- `marketPrice`
- `inRewardPool`
- `description`
- `attributeModifiers`
- `statModifiers`

### Campos Opcionales Importantes

- `iconFile`
- `aiTags`
- `offerChance`
- `availableFromRegionIndex`
- `availableUntilRegionIndex`
- `allowedRegionDefinitionIds`
- `allowedSlots`
- `handedness`
- `weaponStyle`
- `baseAttackRange`
- `conditionalModifiers`
- `combatEffects`

Reglas practicas del sistema actual:

- si un arma puede ir en `weapon` y `offhand`, decláralo en `allowedSlots`
- si un arma se equipa en `offhand`, sus modificadores y efectos se aplican al `50%`
- si el arma es `two-handed`, bloqueará `offhand`

### Quien Lee Estos Datos

- `src/equipment.js`
  - validacion, equipamiento, summary, modifiers
- `src/appProfile.js`
  - reward pool, market, inventario, starter gear
  - aplica la penalizacion de aparicion para items ya poseidos y respeta bloqueos por region
- `src/contentVisuals.js`
  - iconos
- `src/enemyAi.js`
  - valoracion de gear

### Nuevos Campos Utiles Para Items Complejos

- `conditionalModifiers`
  - sirve para items que solo mejoran builds melee o solo ranged
  - cada entrada puede tener:
    - `combatStyle`
    - `attributeModifiers`
    - `statModifiers`
    - `combatEffects`
- `combatEffects`
  - sirve para efectos de combate no cubiertos por `statModifiers`
  - hoy soporta:
    - `onHitStatuses`
    - `attackSplash`
    - `allyAttackIntervalAuras`
    - `proximityDamageAuras`

### Ejemplo: item condicional por estilo de combate

```js
{
  id: "hunters-guild-signet",
  name: "Hunter's Guild Signet",
  iconLabel: "HG",
  slot: "amulet",
  aiTags: ["ranged", "tempo", "poke"],
  marketPrice: 20,
  inRewardPool: true,
  offerChance: 34,
  description: "A signet prized by hunters that sharpens ranged tempo and reach.",
  attributeModifiers: {},
  statModifiers: {},
  conditionalModifiers: [
    {
      combatStyle: "ranged",
      statModifiers: {
        attackRange: 20,
        attackInterval: -0.12
      }
    }
  ]
}
```

### Ejemplo: item con efectos de combate authored

```js
{
  id: "war-hammer",
  name: "War Hammer",
  iconLabel: "WM",
  slot: "weapon",
  aiTags: ["offense", "burst", "antiArmor", "control", "frontline"],
  marketPrice: 42,
  inRewardPool: true,
  offerChance: 20,
  handedness: "two-handed",
  weaponStyle: "melee",
  baseAttackRange: 26,
  description: "A crushing two-handed hammer that catches clustered enemies in the same swing.",
  attributeModifiers: {},
  statModifiers: {
    attackDamage: 10,
    attackInterval: 0.6,
    piercingDamage: 6,
    stunChance: 0.14,
    stunDurationSeconds: 1.25
  },
  combatEffects: {
    attackSplash: {
      radius: 34,
      maxTargets: 3
    }
  }
}
```

### Ejemplo: item no-arma

```js
{
  id: "barbute",
  name: "Barbute",
  iconLabel: "BB",
  slot: "head",
  aiTags: ["defense", "frontline"],
  marketPrice: 18,
  inRewardPool: true,
  offerChance: 45,
  description: "A solid helm that favors protection over comfort.",
  attributeModifiers: {},
  statModifiers: {
    cost: 4,
    armor: 4,
    moveSpeed: -2
  }
}
```

### Ejemplo: arma

```js
{
  id: "shortbow",
  name: "Shortbow",
  iconLabel: "SB",
  slot: "weapon",
  aiTags: ["ranged", "tempo", "mobility"],
  marketPrice: 18,
  inRewardPool: true,
  offerChance: 48,
  handedness: "two-handed",
  weaponStyle: "ranged",
  baseAttackRange: 90,
  description: "A quicker bow with lighter shots and shorter reach.",
  attributeModifiers: {},
  statModifiers: {
    attackDamage: 1,
    attackInterval: -0.12,
    attackRange: -24
  }
}
```

### Si Quitas Un Item

Revisa:

- inventario persistido
- loadouts equipados
- starter equipment
- eventos o rewards que lo referencien

### Si Agregas Una Stat Nueva

Tambien debes tocar:

- `src/equipment.js`
- `src/slotAttributes.js`
- el sistema de batalla que use esa stat
- tooltips/UI si hace falta mostrarla

Recordatorio para el authoring actual de atributos del slot:

- `Strength`: `+2` dano melee por punto
- `Agility`: `+4` move speed y `-0.04` attack interval por punto
- `Dexterity`: `+2` dano ranged y `+8` rango por punto
- `Vitality`: `+10` HP maximo por punto

### Si Agregas Un Efecto De Combate Nuevo

Tambien debes tocar:

- `src/equipment.js`
  - para agregar el campo a la agregacion de modifiers/effects
- `src/slotAttributes.js`
  - para exponer el valor derivado a la definicion final
- `src/game/systems/combatSystem.js`
  - para ejecutar el efecto real
- `src/enemyAi.js`
  - si quieres que la AI lo valore bien
- tooltips/UI/debug
  - si hace falta mostrarlo

## Agregar, Modificar O Quitar Habilidades Activas Del Jugador

### Archivo Principal

- `data/runUpgrades.js`

### Estructura

Cada skill activa vive en `activeSkillTrees`.

### Campos Recomendados Del Tree

- `id`
- `category`
- `name`
- `iconFile` o `iconLabel`
- `aiTags`
- `levels`

### Campos Requeridos Por Nivel

- `description`
- `cooldownSeconds`
- `type`

### Campos Opcionales Por Nivel

- `value`
- `durationSeconds`

### Quien Lo Lee

- `src/runProgression.js`
  - ownership y level up choices
- `src/game/systems/skillSystem.js`
  - ejecucion real
- `src/contentVisuals.js`
  - icon rendering
- `src/enemyAi.js`
  - equip y timing AI

### Tipos Actuales Ya Soportados

- `resource`
- `damage-all-enemies`
- `stun-all-enemies`
- `heal-all-friendlies`
- `reset-cooldowns`
- `cooldown-haste`
- `damage-boost`
- `convert-enemy-units`

### Ejemplo

```js
{
  id: "shock-order",
  category: "active",
  name: "Shock Order",
  iconFile: "thunder-struck.svg",
  iconLabel: "SO",
  aiTags: ["control", "defense"],
  levels: [
    {
      description: "Stun all enemy units on the battlefield for 5 seconds.",
      cooldownSeconds: 26,
      type: "stun-all-enemies",
      durationSeconds: 5
    }
  ]
}
```

### Cuando Hace Falta Runtime

Si `type` no existe todavia, toca:

- `src/game/systems/skillSystem.js`
- `src/game/scene/BattleScene.js` si necesita VFX
- docs y testing

## Agregar, Modificar O Quitar Habilidades Pasivas Del Jugador

### Archivo Principal

- `data/runUpgrades.js`

### Estructura

Cada skill pasiva vive en `passiveSkillTrees`.

### Campos Clave

- `id`
- `category`
- `name`
- `availableTo`
- `aiTags`
- `levels`

### Campos Por Nivel

- `description`
- `bonuses`

### Quien Lo Lee

- `src/runProgression.js`
  - resolve y aggregate bonuses
- `src/factionBonuses.js`
  - merge final antes de batalla
- sistemas de batalla/economia

### Ejemplo

```js
{
  id: "stone-ramparts",
  category: "passive",
  name: "Stone Ramparts",
  availableTo: ["player", "enemy"],
  aiTags: ["defense", "sustain"],
  levels: [
    {
      description: "Increase base max HP by 25.",
      bonuses: {
        baseMaxHpBonus: 25
      }
    }
  ]
}
```

### Si El Bonus Es Nuevo

Tambien toca:

- `src/runProgression.js`
- `src/factionBonuses.js`
- el sistema que consume el bonus

## Agregar, Modificar O Quitar Pasivas De Unidad

### Archivo Principal

- `data/unitPassiveAbilities.js`

### Campos Clave

- `id`
- `name`
- `allowedRoles`
- `aiTags`
- `levels`

### Campos Por Nivel

Dependen del `type`, pero siempre:

- `type`
- `description`

### Quien Lo Lee

- `src/unitPassiveProgression.js`
- `src/enemyAi.js`
- sistemas de combate

### Ejemplo

```js
{
  id: "battle-recovery",
  name: "Battle Recovery",
  allowedRoles: ["melee", "ranged"],
  aiTags: ["sustain", "defense"],
  levels: [
    {
      type: "battle-recovery",
      description: "Regenerate 1 HP per second.",
      hpPerSecond: 1
    }
  ]
}
```

### Ojo

`allowedRoles` depende del rol de combate actual. Si cambias armas y cambias rango, una unidad puede cambiar de pool usable.

## Agregar, Modificar O Quitar Nodos De Campania

### Archivos Principales

- `data/campaignNodeDefinitions.js`
- `src/campaignState.js`

### Que Va En Cada Uno

- `campaignNodeDefinitions.js`
  - nombre
  - label corto
  - texto visible
  - tags
- `campaignState.js`
  - generacion
  - payload
  - transiciones
  - reglas estructurales

### Tipos Actuales

- `battle`
- `market`
- `training`
- `engineers-guild`
- `event`
- `random-event`

### Importante

Cambiar labels o description es solo data.

Agregar un tipo nuevo de nodo casi siempre requiere:

- `data/campaignNodeDefinitions.js`
- `src/campaignState.js`
- `src/appController.js`
- `src/appProfile.js` si aplica efectos persistidos
- docs y tests

### Ejemplo: cambiar copy de un nodo existente

```js
{
  id: "training",
  name: "Training",
  shortLabel: "Training",
  actionLabel: "Enter Training",
  description: "Spend gold to drill one unit slot and grant it a targeted attribute point.",
  tags: ["growth", "precision", "economy"]
}
```

## Agregar, Modificar O Quitar Eventos De Nodos

### Archivo Principal

- `data/campaignEventDefinitions.js`

### Dos Familias

- `campaignEventDefinitions`
  - eventos authored con elecciones
- `campaignRandomOutcomeDefinitions`
  - outcomes instantaneos

### Campos Comunes

- `id`
- `name`
- `description`

### Eventos Con Choices

Cada choice puede tener:

- `id`
- `label`
- `description`
- `successChance`
- `successEffects`
- `failureEffects`
- `failureTriggersBattle`

### Efectos Ya Soportados

- `goldDelta`
- `campHpDelta`
- `playerRunXp`
- `unitSlotXp`
- `unitSlotTarget`
- `randomItemCount`

### Quien Lee Esto

- `src/appController.js`
- `src/appProfile.js`
- `src/campaignState.js`

### Ejemplo

```js
{
  id: "bridge-toll",
  name: "Bridge Toll",
  description: "A narrow bridge is held by opportunists who know every army needs a crossing.",
  choices: [
    {
      id: "pay-the-toll",
      label: "Pay The Toll",
      description: "Spend coin, keep the column moving, and save your strength.",
      successChance: 1,
      successEffects: {
        goldDelta: -10,
        campHpDelta: 6
      }
    }
  ]
}
```

### Si Quieres Un Efecto Nuevo

Debes extender:

- `src/appProfile.js`
  - `applyCampaignEffects`
- UI si debe mostrarse
- docs y testing

## Cambiar Regiones Y Pathing De Campania

### Archivos Principales

- `data/campaignRegionDefinitions.js`
- `src/campaignState.js`
- `data/gameConfig.js`

### Que Define Una Region

- `id`
- `name`
- `theme`
- `strategyTags`
- `enemyPlanning`
- `commanderProfilePool`
- `rewardMultiplier`
- `nodeBudgets`
- `pathRules`

### Que Manda El Pathing Global

- `campaignBalance.regionCount`
- `campaignBalance.minNodesPerRegion`
- `campaignBalance.maxNodesPerRegion`
- `campaignBalance.mapColumnCount`
- `campaignBalance.internalStepCount`
- `campaignBalance.minLaneCount`
- `campaignBalance.maxLaneCount`
- `campaignBalance.minNodesPerStep`
- `campaignBalance.maxNodesPerStep`
- `campaignBalance.minConnectionsPerStep`
- `campaignBalance.maxConnectionsPerStep`
- `campaignBalance.regionCompletionReward`

### Ejemplo

```js
{
  id: "border-marches",
  name: "Border Marches",
  theme: "Wind-beaten forts and wary sentries define the opening advance.",
  strategyTags: ["frontline", "defense", "sustain"],
  enemyPlanning: {
    runLevelOffset: 0,
    startingGoldMultiplier: 0.95,
    startingGoldFlat: 0,
    rewardDraftBonus: 0,
    campPlanningPassBonus: 0
  },
  commanderProfilePool: [
    { profileId: "bulwark", weight: 5 },
    { profileId: "skirmisher", weight: 2 }
  ],
  rewardMultiplier: 1,
  nodeBudgets: {
    market: { min: 1, max: 2 },
    training: { min: 1, max: 2 },
    "engineers-guild": { min: 0, max: 1 },
    eventTotal: { min: 2, max: 4 },
    "random-event": { min: 0, max: 1 }
  },
  pathRules: {
    guaranteedEngineerMaxColumn: 2
  }
}
```

### Ojo Con Esto

La generacion actual fuerza reglas estructurales:

- primer nodo siempre es `battle`
- mapa de 10 columnas con 5 lanes fijas por region
- 1 a 2 `market` por region
- 2 a 6 nodos de evento totales por region
- 0 a 1 `engineers-guild` por region
- si una region no tuvo engineer, la siguiente garantiza uno temprano
- los caminos interconectados pueden bloquear nodos mas adelante al comprometer una rama

Si cambias pathing, valida que esas reglas sigan intactas o actualiza docs y runtime juntos.

## Ajustar AI Tags Para Que El Enemigo Entienda Contenido Nuevo

### Archivos Mas Importantes

- `data/unitDefinitions.js`
- `data/itemDefinitions.js`
- `data/runUpgrades.js`
- `data/unitPassiveAbilities.js`
- `data/campUpgrades.js`
- `data/enemyAiProfiles.js`
- `src/enemyAi.js`
- `src/enemyBattleRoster.js`
- `src/appProfile.js`

### Regla Practica

Antes de tocar heuristicas complejas, intenta describir el contenido nuevo con `aiTags`.

Ejemplos utiles:

- `frontline`
- `ranged`
- `tempo`
- `burst`
- `defense`
- `sustain`
- `control`
- `economy`
- `swarm`
- `mobility`
- `antiArmor`
- `poke`

### Cuando Tocar Runtime

Si el enemigo sigue tomando malas decisiones aun con tags buenos:

- revisa `data/enemyAiProfiles.js`
- revisa si el commander necesita otra `buildRolePreferences`
- revisa si el commander necesita otra `regionalPlanning`
- revisa si la region necesita otros `strategyTags` o `enemyPlanning`
- revisa `src/enemyAi.js`
- revisa `src/enemyBattleRoster.js` si el problema es de identidad de spawn, labels o cooldown por slot
- agrega escenarios a `data/aiTestScenarios.js`

## Errores Comunes

### 1. Agregar contenido en data pero olvidar starter gear

Consecuencia:
- slots invalidos
- carga reparada con fallback inesperado

### 2. Inventar una stat nueva solo en el item

Consecuencia:
- tooltip la muestra pero batalla no la usa

### 3. Agregar una skill con `type` nuevo sin tocar `skillSystem`

Consecuencia:
- aparece en camp
- no hace nada o rompe en batalla

### 4. Quitar contenido sin pensar en saves

Consecuencia:
- ids viejos persistidos
- loadouts o choices invalidos

### 5. Duplicar numeros en controller/runtime

Consecuencia:
- tuning dificil
- docs y comportamiento divergen

### 6. No poner `aiTags`

Consecuencia:
- el enemigo puede usar/legalmente equipar el contenido, pero valorarlo mal

### 7. Meter reglas de balance en UI

Consecuencia:
- el numero “verdadero” queda escondido en varios lugares

## Checklist Final De Validacion

### Siempre

1. Corre `npm run build`.
2. Corre `npm run ai:sim` si tocaste AI, contenido que usa AI o campaign pacing.
3. Revisa `TESTING.md` y ejecuta al menos la seccion relevante.

### Si Tocaste Unidades

1. Spawn legal.
2. Cost/cooldown correctos.
3. Tooltip y panel de detalle correctos.
4. Enemy AI no spawnea ids invalidos.

### Si Tocaste Items

1. Aparecen en reward pool o market segun corresponda.
2. Tooltip correcto.
3. Equip/unequip correcto.
4. Enemy AI puede valorarlos.

### Si Tocaste Skills

1. Choice modal correcto.
2. Equip en camp correcto.
3. Cooldown correcto.
4. Efecto real correcto.
5. Enemy AI no los malgasta de forma obvia.

### Si Tocaste Campaign

1. Fresh run arranca con battle.
2. Siempre hay un battle en la bifurcacion.
3. Special nodes no rompen el maximo.
4. Event y services completan nodo correctamente.

## Propuesta De Claridad Para El Futuro

Hoy el pipeline esta bastante bien, pero hay dos puntos donde conviene documentar mejor:

1. `unitDefinitions.js` define la base compartida y el espejo runtime enemigo derivado, pero el comportamiento real final depende tambien de:
   - atributos del slot
   - pasivas del slot
   - equipamiento
   - bonuses de run
   - camp upgrades
   - arma equipada que puede cambiar melee/ranged

2. `campaignNodeDefinitions.js` define labels y copy, pero no define por si solo el comportamiento.
   - la generacion real vive en `src/campaignState.js`
   - la resolucion real vive en `src/appController.js` y `src/appProfile.js`

Regla de documentacion recomendada:

- `data/*` dice que existe y como se configura
- `src/*` dice como entra al runtime

## Glosario Corto

- `run`: progreso actual de la partida en curso
- `slot`: ranura persistente de unidad del jugador
- `rank`: progreso de un slot de unidad
- `active skill`: habilidad manual equipable
- `passive skill`: bonus pasivo de run
- `unit passive`: bonus pasivo propio de un slot/unidad
- `campaign node`: punto elegible de la ruta
- `special node`: nodo no-battle dentro de la region
- `starter gear`: equipamiento inicial sembrado al crear o reparar un slot
