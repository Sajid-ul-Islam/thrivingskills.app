const fs = require('fs');
const path = require('path');

function getAllFiles(dir, exts = ['.ts', '.tsx']) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      if (!file.startsWith('.') && file !== 'node_modules') {
        results = results.concat(getAllFiles(fullPath, exts));
      }
    } else if (exts.some(ext => file.endsWith(ext))) {
      results.push(fullPath);
    }
  });
  return results;
}

const files = getAllFiles('src').concat(['App.tsx']);
console.log('--- AUDITING', files.length, 'FILES ---');

const issues = [];

files.forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split(/\r?\n/);

  // Check 1: Unresolved relative imports
  const importRegex = /from\s+['"](\.[^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    const relPath = match[1];
    const dir = path.dirname(f);
    let resolved = path.resolve(dir, relPath);
    const exists =
      fs.existsSync(resolved + '.ts') ||
      fs.existsSync(resolved + '.tsx') ||
      fs.existsSync(resolved + '.js') ||
      fs.existsSync(resolved + '/index.ts') ||
      fs.existsSync(resolved + '/index.tsx') ||
      fs.existsSync(resolved);
    if (!exists) {
      issues.push({ file: f, line: 1, type: 'Broken Import', msg: `Cannot resolve import: ${relPath}` });
    }
  }

  // Check 1b: Unresolved relative requires (assets, images, scripts)
  const requireRegex = /require\(['"](\.[^'"]+)['"]\)/g;
  let reqMatch;
  while ((reqMatch = requireRegex.exec(content)) !== null) {
    const rel = reqMatch[1];
    const dir = path.dirname(f);
    const resolved = path.resolve(dir, rel);
    const exists =
      fs.existsSync(resolved + '.ts') ||
      fs.existsSync(resolved + '.tsx') ||
      fs.existsSync(resolved + '.js') ||
      fs.existsSync(resolved + '.png') ||
      fs.existsSync(resolved + '.jpg') ||
      fs.existsSync(resolved + '.jpeg') ||
      fs.existsSync(resolved);
    if (!exists) {
      issues.push({ file: f, line: 1, type: 'Broken Asset Require', msg: `Cannot resolve require('${rel}')` });
    }
  }

  // Check 2: Missing styles referenced in component
  if (f.endsWith('.tsx') && content.includes('StyleSheet.create')) {
    const styleDefLineIndex = lines.findIndex((l) => l.includes('StyleSheet.create'));
    const styleDefs = lines.slice(styleDefLineIndex).join('\n');

    lines.slice(0, styleDefLineIndex).forEach((line, idx) => {
      const styleMatches = line.match(/styles\.([a-zA-Z0-9_]+)/g);
      if (styleMatches) {
        styleMatches.forEach((sm) => {
          const styleKey = sm.replace('styles.', '');
          // Check if key exists in styleDefs
          const keyRegex = new RegExp(`\\b${styleKey}\\s*:`);
          if (!keyRegex.test(styleDefs)) {
            issues.push({
              file: f,
              line: idx + 1,
              type: 'Missing Style Definition',
              msg: `styles.${styleKey} is used in JSX but not defined in StyleSheet.create`,
            });
          }
        });
      }
    });
  }

  const isTestFile = f.includes(`${path.sep}__tests__${path.sep}`) || f.includes('/__tests__/');

  // Check 3: Check for timer leaks in runtime code (exclude Jest specs)
  if (!isTestFile && content.includes('setInterval(') && !content.includes('clearInterval(')) {
    issues.push({ file: f, line: 1, type: 'Potential Timer Leak', msg: 'setInterval used without clearInterval' });
  }

  // Check 4: Check for Facebook / Google social remnants in auth
  lines.forEach((line, idx) => {
    if (
      (line.includes('facebook') || line.includes('Facebook')) &&
      !line.includes('//') &&
      !line.includes('logo-facebook') &&
      !line.includes('social') &&
      !line.includes('Social') &&
      !line.includes('Profile') &&
      !line.includes('Messenger') &&
      !line.includes('messenger') &&
      !line.includes('CRM') &&
      !line.includes('crm') &&
      !f.includes('FloatingCrmWidget') &&
      !f.includes('mockData') &&
      !f.includes('AboutTSLModal') &&
      !f.includes('aboutTSL.data') &&
      !f.includes('SupportContactModal') &&
      !f.includes('HelpFaqModal') &&
      !f.includes('BrandDrawer') &&
      !f.includes('config') &&
      !f.includes('types') &&
      !f.includes('client requirement') &&
      !f.includes('client revetment')
    ) {
      issues.push({ file: f, line: idx + 1, type: 'Social Auth Remnant', msg: line.trim() });
    }
  });

  // Check 5: Check for unhandled JSON.parse
  lines.forEach((line, idx) => {
    if (line.includes('JSON.parse(') && !line.includes('try') && !content.includes('try {')) {
      issues.push({ file: f, line: idx + 1, type: 'Unsafe JSON.parse', msg: line.trim() });
    }
  });

  // Check 6: Validate Android AccessibilityRole values against ReactAccessibilityDelegate.kt
  // Invalid values (e.g. "alertdialog", "dialog") throw native IllegalArgumentException on Android Fabric.
  const VALID_ANDROID_A11Y_ROLES = new Set([
    'none',
    'button',
    'dropdownlist',
    'togglebutton',
    'link',
    'search',
    'image',
    'imagebutton',
    'keyboardkey',
    'text',
    'adjustable',
    'summary',
    'header',
    'alert',
    'checkbox',
    'combobox',
    'menu',
    'menubar',
    'menuitem',
    'progressbar',
    'radio',
    'radiogroup',
    'scrollbar',
    'spinbutton',
    'switch',
    'tab',
    'tabbar',
    'tablist',
    'timer',
    'list',
    'grid',
    'pager',
    'scrollview',
    'horizontalscrollview',
    'viewgroup',
    'webview',
    'drawerlayout',
    'slidingdrawer',
    'iconmenu',
    'toolbar',
  ]);
  lines.forEach((line, idx) => {
    const roleMatch = line.match(/accessibilityRole=["']([^"']+)["']/);
    if (roleMatch && !VALID_ANDROID_A11Y_ROLES.has(roleMatch[1].toLowerCase())) {
      issues.push({
        file: f,
        line: idx + 1,
        type: 'Invalid Android AccessibilityRole',
        msg: `accessibilityRole="${roleMatch[1]}" crashes Android Fabric (ReactAccessibilityDelegate.fromValue)`,
      });
    }
  });
});

console.log('Total issues discovered:', issues.length);
issues.forEach(i => console.log(`[${i.type}] ${path.relative('.', i.file)}:${i.line} -> ${i.msg}`));

if (
  issues.some(
    i =>
      i.type === 'Broken Import' ||
      i.type === 'Broken Asset Require' ||
      i.type === 'Missing Style Definition' ||
      i.type === 'Invalid Android AccessibilityRole'
  )
) {
  process.exit(1);
}
