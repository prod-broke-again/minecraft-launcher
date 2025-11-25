import { Command } from 'commander'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
// Используем any для совместимости с разными версиями XMCL API
// eslint-disable-next-line @typescript-eslint/no-var-requires
const installer: any = require('@xmcl/installer')
// eslint-disable-next-line @typescript-eslint/no-var-requires
const core: any = require('@xmcl/core')

const program = new Command()

function ensureDir(p: string) {
  if (!existsSync(p)) mkdirSync(p, { recursive: true })
}

const BMCL_MANIFEST = 'https://bmclapi2.bangbang93.com/mc/game/version_manifest.json'
const BMCL_ASSETS = 'https://bmclapi2.bangbang93.com/assets'
const BMCL_MAVEN = 'https://bmclapi2.bangbang93.com/maven'

async function listVersions(minInclusive: string): Promise<string[]> {
  const list: any = await installer.getVersionList({ remote: BMCL_MANIFEST })
  const versions: string[] = (list.versions || [])
    .filter((v: any) => v.type === 'release')
    .map((v: any) => v.id)
  const idx = versions.indexOf(minInclusive)
  return idx >= 0 ? versions.slice(0, idx + 1) : versions
}

async function installMinecraft(root: string, version: string) {
  const manifest: any = await installer.getVersionList({ remote: BMCL_MANIFEST })
  const meta = (manifest.versions || []).find((v: any) => v.id === version)
  if (!meta) throw new Error(`Не найдена версия ${version} в манифесте`)
  // Полная установка: json, jar, assets, libraries
  await installer.install(meta, root, {
    assetsHost: [BMCL_ASSETS, 'https://resources.download.minecraft.net'],
    mavenHost: [BMCL_MAVEN],
  })
}

async function installOptifineFor(root: string, optifineJarPath: string) {
  if (typeof installer.installOptifine !== 'function') throw new Error('installOptifine недоступен в текущей версии пакета')
  await installer.installOptifine(optifineJarPath, root)
}

async function doLaunch(root: string, version: string) {
  const proc = await core.launch({
    gamePath: root,
    version: (version as any),
    auth: { type: 'offline', name: 'Player' },
  })
  proc.stdout?.on('data', (d: Buffer) => process.stdout.write(d))
  proc.stderr?.on('data', (d: Buffer) => process.stderr.write(d))
}

program
  .name('xmcl-launcher')
  .description('Простой лаунчер Minecraft на XMCL')
  .version('0.1.0')

program
  .command('list')
  .description('Показать доступные версии >= 1.19.4 (релизы)')
  .action(async () => {
    const vs = await listVersions('1.19.4')
    console.log(vs.join('\n'))
  })

program
  .command('install')
  .description('Установить версию в локальную папку лаунчера (./minecraft)')
  .option('-m, --mc-version <id>', 'Версия, например 1.19.4 или latest', 'latest')
  .option('--optifine <path>', 'Путь к OptiFine installer .jar', '')
  .action(async (opts: { mcVersion: string; optifine?: string }) => {
    const root = join(process.cwd(), 'minecraft')
    ensureDir(root)

    let version: string = opts.mcVersion
    if (version === 'latest') {
      const vs = await listVersions('1.19.4')
      version = vs[0] || '1.19.4'
    }

    console.log(`Устанавливаю Minecraft ${version} в ${root}`)
    await installMinecraft(root, version)
    if (opts.optifine) {
      console.log('Устанавливаю OptiFine из файла:', opts.optifine)
      await installOptifineFor(root, opts.optifine)
    }
    console.log('Готово.')
  })

program
  .command('start')
  .description('Запустить игру из ./minecraft')
  .option('-m, --mc-version <id>', 'Версия, например 1.19.4 или latest', 'latest')
  .action(async (opts: { mcVersion: string }) => {
    const root = join(process.cwd(), 'minecraft')
    ensureDir(root)

    let version: string = opts.mcVersion
    if (version === 'latest') {
      const vs = await listVersions('1.19.4')
      version = vs[0] || '1.19.4'
    }
    console.log(`Запуск Minecraft ${version} из ${root}`)
    await doLaunch(root, version)
  })

program.parseAsync(process.argv)


