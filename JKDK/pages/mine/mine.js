const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    hasLogin: false,
    userInfo: null,
    nickName: '未登录',
    avatarUrl: '/images/default-avatar.png',
    checkinCount: 0,
    isLogging: false,
    isLoading: true
  },

  onLoad() {
    this.checkLoginStatus();
  },

  onShow() {
    this.checkLoginStatus();
  },

  checkLoginStatus() {
    const globalData = app.globalData;
    const hasLogin = globalData.hasLogin;
    const userInfo = globalData.userInfo;
    
    console.log('检查登录状态:', { hasLogin, userInfo });
    
    let nickName = '未登录';
    let avatarUrl = '/images/default-avatar.png';
    
    if (hasLogin && userInfo) {
      nickName = userInfo.nickName || userInfo.nickname || userInfo.userName || '微信用户';
      avatarUrl = userInfo.avatarUrl || '/images/default-avatar.png';
      
      console.log('设置用户信息:', { nickName, avatarUrl });
      
      if (!userInfo.avatarUrl || userInfo.nickName === '微信用户') {
        // 用户信息不完整，提示重新授权
        setTimeout(() => {
          this.showReAuthPrompt();
        }, 500);
      }
    }
    
    this.setData({
      hasLogin,
      userInfo,
      nickName,
      avatarUrl,
      isLogging: false,
      isLoading: false
    });
    
    if (hasLogin) {
      this.getCheckinCount();
    } else {
      this.setData({ checkinCount: 0 });
    }
  },

  showReAuthPrompt() {
    wx.showModal({
      title: '用户信息不完整',
      content: '需要重新获取您的微信头像和昵称，是否重新授权？',
      confirmText: '重新授权',
      cancelText: '暂不',
      success: (res) => {
        if (res.confirm) {
          this.handleReAuthorize();
        }
      }
    });
  },

  handleReAuthorize() {
    if (this.data.isLogging) return;
    this.setData({ isLogging: true });
    
    app.forceReLogin((isSuccess) => {
      this.setData({ isLogging: false });
      if (isSuccess) {
        this.checkLoginStatus();
      }
    });
  },

  getCheckinCount() {
    const openid = app.globalData.openid;
    if (!openid) {
      this.setData({ checkinCount: 0 });
      return;
    }
    
    db.collection('checkinRecords')
      .where({ openid })
      .count({
        success: (res) => {
          this.setData({
            checkinCount: res.total
          });
        },
        fail: () => {
          this.setData({
            checkinCount: 0
          });
        }
      });
  },

  handleLogin() {
    if (this.data.isLogging) return;
    this.setData({ isLogging: true });
    
    app.doLoginWithAgreement((isSuccess) => {
      this.setData({ isLogging: false });
      if (isSuccess) {
        this.checkLoginStatus();
      }
    });
  },

  handleLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          app.doLogout((isSuccess) => {
            if (isSuccess) {
              this.checkLoginStatus();
            }
          });
        }
      }
    });
  },

  goHistory() {
    if (!this.data.hasLogin) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    
    wx.navigateTo({
      url: '/pages/mine/history'
    });
  }
});