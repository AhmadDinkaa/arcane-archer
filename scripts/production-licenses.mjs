import { readFileSync } from 'node:fs';

export const licenseReport = 'licenses/bundled-packages.json';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').trim();
const normalize = text => text.replaceAll('\r\n', '\n');
const trimLines = text => normalize(text).split('\n').map(line => line.trim()).join('\n');

export function productionLicenses() {
  return {
    name: 'arcane-archer:production-licenses',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const report = bundle[licenseReport];
        const packages = JSON.parse(report.source);
        const chunks = Object.values(bundle).filter(file => file.type === 'chunk');
        const moduleIds = new Set(chunks.flatMap(chunk => chunk.moduleIds));

        // These npm tarballs omit their upstream license files.
        const supplements = {
          '@pixi/colord@2.9.6': () => read('./license-text/colord-MIT.txt'),
          '@pixi/text-html@7.4.3': () => read('../public/licenses/PixiJS-MIT.txt'),
          gsap: () => {
            const notices = [...moduleIds]
              .filter(id => id.includes('/node_modules/gsap/'))
              .flatMap(id => normalize(readFileSync(id, 'utf8')).match(/\/\*![\s\S]*?\*\//g) ?? []);
            const shippedNotices = chunks.flatMap(chunk => chunk.code.match(/\/\*![\s\S]*?\*\//g) ?? [])
              .map(trimLines);
            if (!notices.length || notices.some(notice => !shippedNotices.includes(trimLines(notice)))) {
              this.error('The GSAP source notices must be preserved in the shipped JavaScript.');
            }
            return notices.join('\n\n');
          },
        };
        for (const entry of packages) {
          const supplement = supplements[`${entry.name}@${entry.version}`] ?? supplements[entry.name];
          if (supplement) entry.text = supplement();
          if (!entry.identifier || !entry.text) {
            this.error(`Missing production license text for ${entry.name}@${entry.version}.`);
          }
        }

        // CSS/font assets and virtual modules are outside Vite's package inventory.
        const additionalNotices = [
          ['Cinzel (Fontsource)', '../node_modules/@fontsource/cinzel/LICENSE'],
          ['Manrope (Fontsource)', '../node_modules/@fontsource/manrope/LICENSE'],
          ['Vite module-preload polyfill', '../node_modules/vite/LICENSE.md'],
          ['Rolldown runtime', '../node_modules/rolldown/LICENSE'],
          ['Rolldown upstream notices', '../node_modules/rolldown/THIRD-PARTY-LICENSE'],
        ];
        const runtimeVersions = new Set([...moduleIds].flatMap(id =>
          id.match(/^\0@oxc-project\+runtime@([^/]+)\//)?.[1] ?? []));
        for (const version of runtimeVersions) {
          additionalNotices.push([
            `Oxc Runtime ${version}`, `./license-text/oxc-runtime-${version}-MIT.txt`,
          ]);
        }
        if (runtimeVersions.size) {
          additionalNotices.push(['Babel helpers in Oxc Runtime', './license-text/babel-MIT.txt']);
        }

        const sections = packages.map(({ name, version, identifier, text }) =>
          `## ${name} ${version} (${identifier})\n\n${text}`);
        sections.push(...additionalNotices.map(([name, path]) => `## ${name}\n\n${read(path)}`));
        delete bundle[licenseReport];
        this.emitFile({
          type: 'asset',
          fileName: 'licenses/THIRD-PARTY-NOTICES.txt',
          source: ['# Third-party notices for the Arcane Archer production build', ...sections].join('\n\n') + '\n',
        });
      },
    },
  };
}
