const nodeFs = require('fs');
const nodePath = require('path');

describe('WordPress Native Plugin Auto-Updater (Option A — Zero SSH Secrets)', () => {
  const rootDir = nodePath.resolve(process.cwd());
  const phpPath = nodePath.join(
    rootDir,
    'backend-plugin',
    'ts-mobile-bridge',
    'ts-mobile-bridge.php'
  );
  const workflowPath = nodePath.join(rootDir, '.github', 'workflows', 'publish-plugin-release.yml');

  it('declares Update URI and registers TSMB_Updater with strict package pinning & SHA-256 checks', () => {
    const php: string = nodeFs.readFileSync(phpPath, 'utf8');

    expect(php).toContain('Update URI: https://github.com/Sajid-ul-Islam/thrivingskills.app');
    expect(php).toContain('class TSMB_Updater');
    expect(php).toContain("add_filter('update_plugins_github.com'");
    expect(php).toContain("add_filter('plugins_api'");
    expect(php).toContain("add_filter('upgrader_pre_download'");
    expect(php).toContain("hash_file('sha256'");
    expect(php).toContain("'tsmb_checksum_missing'");
    expect(php).toContain("consume_rate_limit('ssl_ipn'");
    expect(php).toContain(
      "ALLOWED_PACKAGE_PREFIX = 'https://github.com/Sajid-ul-Islam/thrivingskills.app/releases/download/'"
    );

    // Both SSLCommerz outbound calls must explicitly enforce TLS verification
    const initBlockSsl = php.slice(
      php.indexOf('function init_sslcommerz_checkout'),
      php.indexOf('function handle_sslcommerz_ipn')
    );
    const ipnBlockSsl = php.slice(
      php.indexOf('function handle_sslcommerz_ipn'),
      php.indexOf('function revoke_token')
    );
    expect(initBlockSsl).toContain("'sslverify' => true");
    expect(ipnBlockSsl).toContain("'sslverify' => true");

    // Must run outside is_admin() so WP-Cron background auto-updates work automatically
    const initBlock = php.slice(php.indexOf('function tsmb_init_plugin'));
    const updaterInitIdx = initBlock.indexOf('TSMB_Updater::init();');
    const isAdminIdx = initBlock.indexOf('if (is_admin())');
    expect(updaterInitIdx).toBeGreaterThan(0);
    expect(isAdminIdx).toBeGreaterThan(updaterInitIdx);

    // Header Version and TSMB_VERSION must match
    const headerVersion = php.match(/^\s*\*\s*Version:\s*(\d+\.\d+\.\d+)/m)?.[1];
    const constVersion = php.match(/define\(\s*'TSMB_VERSION'\s*,\s*'(\d+\.\d+\.\d+)'\s*\)/)?.[1];
    expect(headerVersion).toBeTruthy();
    expect(headerVersion).toBe(constVersion);
  });

  it('publishes release zip + SHA-256 manifest automatically via built-in GITHUB_TOKEN with zero SSH secrets', () => {
    const workflow: string = nodeFs.readFileSync(workflowPath, 'utf8');

    expect(workflow).toContain('backend-plugin/ts-mobile-bridge/**');
    expect(workflow).toContain('secrets.GITHUB_TOKEN');
    expect(workflow).not.toContain('WP_SSH_');
    expect(workflow).toContain('ts-mobile-bridge-manifest.json');
    expect(workflow).toContain('ts-mobile-bridge-latest');
    expect(workflow).toContain('--latest=false');
    expect(workflow).toContain('php -l backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php');
  });
});
