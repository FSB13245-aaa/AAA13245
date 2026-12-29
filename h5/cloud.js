/* 安心陪诊 H5 · 云服务客户端（独立 web 应用 wbapp_A0B47pe9znR4H2wnrJn6Nc） */
(function () {
  var publicConfig = {
    endpoint: 'https://anxin-peizhen-web.app.workbuddy.host',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
    publishableKey: 'wbpk_A0B47pe9znR4H2wnrJn6Nc_kJGXoyYPaUrmEfwSXo0Lxx3YQ3rpqNFg',
  };

  if (!window.WorkBuddyCloud || typeof window.WorkBuddyCloud.createWorkBuddyCloud !== 'function') {
    window.PZCloudError = '云服务 SDK 加载失败，请检查网络后刷新页面';
    return;
  }

  var cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
    endpoint: publicConfig.endpoint,
    oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
    publishableKey: publicConfig.publishableKey,
  });

  window.PZCloud = cloud;
  window.PZPublicConfig = publicConfig;
})();
