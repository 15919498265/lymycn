App({
    globalData: {
      userInfo: null,
      openid: null,
      hasLogin: false,
      isLogging: false
    },
  
    onLaunch() {
      wx.cloud.init({
        env: 'cloud1-9g6glbcef1c6e534',
        traceUser: true,
        envVersion: 'release'
      });
  
      // 每次启动都清除旧的缓存，强制重新获取用户信息
      wx.removeStorageSync('userInfo');
      wx.removeStorageSync('openid');
      
      // 重置全局状态
      this.globalData.userInfo = null;
      this.globalData.openid = null;
      this.globalData.hasLogin = false;
    },
  
    doLoginWithAgreement(callback) {
      const that = this;
      that.globalData.isLogging = true;
      
      // 强制清除旧数据
      wx.removeStorageSync('userInfo');
      wx.removeStorageSync('openid');
      that.globalData.userInfo = null;
      that.globalData.openid = null;
      that.globalData.hasLogin = false;
      
      console.log('开始获取用户授权...');
      
      wx.getUserProfile({
        desc: '用于完善会员资料和排行榜显示',
        success: (res) => {
          console.log('获取用户信息成功:', res.userInfo);
          
          // 确保用户信息格式正确
          const normalizedUserInfo = {
            avatarUrl: res.userInfo.avatarUrl || '',
            nickName: res.userInfo.nickName || '微信用户',
            // 兼容字段
            nickname: res.userInfo.nickName || '微信用户',
            userName: res.userInfo.nickName || '微信用户'
          };
          
          console.log('规范化后的用户信息:', normalizedUserInfo);
          
          that._getOpenidAndUpdateUserInfo(normalizedUserInfo, callback);
        },
        fail: (err) => {
          console.log('获取用户信息失败:', err);
          that.globalData.isLogging = false;
          wx.showToast({ title: '获取用户信息失败', icon: 'none' });
          callback && callback(false);
        }
      });
    },
  
    _getOpenidAndUpdateUserInfo(userInfo, callback) {
      const that = this;
      
      wx.showLoading({
        title: '登录中...',
        mask: true
      });
      
      wx.cloud.callFunction({
        name: 'login',
        data: {},
        success: (cloudRes) => {
          const openid = cloudRes.result.openid;
          console.log('获取openid成功:', openid);
          
          // 验证用户信息是否完整
          if (!userInfo.avatarUrl || !userInfo.nickName) {
            console.error('用户信息不完整:', userInfo);
            wx.hideLoading();
            that.globalData.isLogging = false;
            wx.showToast({ title: '用户信息获取不完整', icon: 'none' });
            callback && callback(false);
            return;
          }
          
          // 保存到本地存储
          wx.setStorageSync('userInfo', userInfo);
          wx.setStorageSync('openid', openid);
          
          // 更新全局数据
          that.globalData.userInfo = userInfo;
          that.globalData.openid = openid;
          that.globalData.hasLogin = true;
          that.globalData.isLogging = false;
          
          wx.hideLoading();
          wx.showToast({ 
            title: '登录成功', 
            icon: 'success',
            duration: 1500
          });
          
          console.log('登录完成，用户信息已保存:', userInfo);
          
          setTimeout(() => {
            callback && callback(true);
          }, 1500);
        },
        fail: (err) => {
          console.error('获取openid失败:', err);
          wx.hideLoading();
          that.globalData.isLogging = false;
          wx.showToast({ title: '登录失败，请重试', icon: 'none' });
          callback && callback(false);
        }
      });
    },
  
    // 强制重新授权方法
    forceReLogin(callback) {
      const that = this;
      
      wx.showModal({
        title: '重新授权',
        content: '需要重新获取您的微信头像和昵称，是否继续？',
        confirmText: '重新授权',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            // 清除所有缓存
            wx.removeStorageSync('userInfo');
            wx.removeStorageSync('openid');
            
            // 重置全局状态
            that.globalData.userInfo = null;
            that.globalData.openid = null;
            that.globalData.hasLogin = false;
            
            // 重新登录
            that.doLoginWithAgreement(callback);
          } else {
            callback && callback(false);
          }
        }
      });
    },
  
    checkLoginBeforeAction(actionName, successCallback) {
      const that = this;
      
      if (this.globalData.hasLogin) {
        successCallback && successCallback();
        return true;
      }
      
      wx.showModal({
        title: '请先登录',
        content: `您需要登录才能${actionName}，是否立即登录？`,
        confirmText: '立即登录',
        cancelText: '稍后再说',
        success: (res) => {
          if (res.confirm) {
            that.doLoginWithAgreement((isSuccess) => {
              if (isSuccess) {
                successCallback && successCallback();
              }
            });
          } else {
            wx.showToast({ title: '已取消操作', icon: 'none' });
          }
        }
      });
      
      return false;
    },
  
    doLogout(callback) {
      wx.removeStorageSync('userInfo');
      wx.removeStorageSync('openid');
      
      this.globalData.userInfo = null;
      this.globalData.openid = null;
      this.globalData.hasLogin = false;
      
      wx.showToast({ title: '退出成功', icon: 'success' });
      
      callback && callback(true);
    }
  });