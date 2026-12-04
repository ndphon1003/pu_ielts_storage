import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/e2e',fullyParallel:false,
 use:{baseURL:'http://127.0.0.1:8100',browserName:'chromium',channel:'chromium',viewport:{width:1440,height:1000},screenshot:'only-on-failure',trace:'retain-on-failure',launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}},
 webServer:{command:'npm start -- --port 8100',url:'http://127.0.0.1:8100',reuseExistingServer:!process.env.CI,timeout:120000},
});
