/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  serverExternalPackages: ['mongoose', 'mongodb'],
  async headers() {
    return [
      {source:'/join/:path*',headers:[{key:'Cache-Control',value:'no-store'},{key:'Referrer-Policy',value:'no-referrer'}]},
      {source:'/session/:path*',headers:[{key:'Cache-Control',value:'no-store'},{key:'Referrer-Policy',value:'no-referrer'}]},
      {source:'/teacher/:path*',headers:[{key:'Cache-Control',value:'no-store'}]},
    ];
  },
};
export default config;
