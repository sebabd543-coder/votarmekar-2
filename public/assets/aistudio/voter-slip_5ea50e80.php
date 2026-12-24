<?php
/*
Plugin Name: Smart Voter Slip Manager
Description: ভোটার তালিকা ও স্লিপ। পেজে [voter_slip] বসান।
Version: 1.0
*/
if (!defined('ABSPATH')) exit;
function vsm_table() { global $wpdb; return $wpdb->prefix . 'vsm_kv'; }
register_activation_hook(__FILE__, function () {
    global $wpdb; require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . vsm_table() . " (k varchar(190) NOT NULL, v longtext NOT NULL, PRIMARY KEY  (k)) " . $wpdb->get_charset_collate() . ';');
    add_role('vsm_staff', 'ভোটার স্টাফ', array('read' => true, 'vsm_view' => true));
});
function vsm_get($k) { global $wpdb; $v = $wpdb->get_var($wpdb->prepare('SELECT v FROM ' . vsm_table() . ' WHERE k=%s', $k)); return $v === null ? null : json_decode($v, true); }
function vsm_boss() { return current_user_can('manage_options'); }
function vsm_staff() { $c = vsm_get('settings/app'); return vsm_boss() || (current_user_can('vsm_view') && !empty($c['login'])); }

function vsm_api($req) {
    global $wpdb; $q = (array) $req->get_json_params(); $op = isset($q['op']) ? $q['op'] : '';
    $cfg = vsm_get('settings/app'); $no = new WP_Error('vsm', 'অনুমতি নেই', array('status' => 403));
    if ($op === 'hasAdmin') return array('r' => true);
    if ($op === 'get') {
        $p = (string) $q['path'];
        if ($p === 'settings/app') return array('r' => $cfg);
        if (strpos($p, 'users/') === 0) return array('r' => vsm_staff() ? array('blocked' => false) : null);
        if (strpos($p, 'public/') === 0 && (vsm_boss() || !empty($cfg['search']))) {
            $key = 'vsm_' . md5($_SERVER['REMOTE_ADDR']); $n = (int) get_transient($key);
            if (!vsm_boss() && $n >= 30) return array('e' => 'অনেকবার সার্চ হয়েছে, পরে চেষ্টা করুন');
            set_transient($key, $n + 1, 600);
            return array('r' => vsm_get($p));
        }
        return $no;
    }
    if ($op === 'list') {
        if ($q['prefix'] === 'users/' && vsm_boss()) return array('r' => array());
        if ($q['prefix'] !== 'voters/' || !vsm_staff()) return $no;
        $rows = $wpdb->get_col($wpdb->prepare('SELECT v FROM ' . vsm_table() . ' WHERE k LIKE %s', 'voters/%'));
        return array('r' => array_map(function ($v) { return json_decode($v, true); }, $rows));
    }
    if ($op === 'put' && vsm_boss()) {
        foreach ((array) $q['items'] as $it) {
            list($k, $v, $merge) = $it;
            if ($merge) $v = array_merge((array) vsm_get($k), $v);
            $v = map_deep($v, function ($x) { return is_string($x) ? sanitize_text_field($x) : $x; });
            if ($wpdb->replace(vsm_table(), array('k' => substr($k, 0, 190), 'v' => wp_json_encode($v))) === false) return array('e' => 'সেভ হয়নি');
        }
        return array('r' => true);
    }
    return $no;
}
add_action('rest_api_init', function () {
    register_rest_route('vsm/v1', '/api', array('methods' => 'POST', 'callback' => 'vsm_api', 'permission_callback' => '__return_true'));
});
add_action('template_redirect', function () {
    if (!isset($_GET['vsm_app'])) return;
    nocache_headers(); header('Content-Type: text/html; charset=utf-8');
    $back = wp_get_referer() ? wp_get_referer() : home_url('/');
    $u = wp_get_current_user();
    $cfg = array('url' => rest_url('vsm/v1/api'), 'nonce' => is_user_logged_in() ? wp_create_nonce('wp_rest') : '',
        'user' => vsm_staff() ? $u->user_email : '', 'boss' => vsm_boss(),
        'login' => wp_login_url($back), 'logout' => html_entity_decode(wp_logout_url($back)),
        'lost' => wp_lostpassword_url(), 'profile' => admin_url('profile.php'),
        'register' => get_option('users_can_register') ? wp_registration_url() : '');
    echo str_replace('/*CFG*/null', wp_json_encode($cfg, JSON_HEX_TAG), file_get_contents(__DIR__ . '/app.html'));
    exit;
});
add_shortcode('voter_slip', function () {
    return '<iframe src="' . esc_url(home_url('/?vsm_app=1')) . '" style="width:100%;height:90vh;border:0" title="Voter Slip"></iframe>';
});
