// components/login-modal/login-modal.js
Component({
    properties: {
      show: {
        type: Boolean,
        value: false
      },
      title: {
        type: String,
        value: '请先登录'
      },
      content: {
        type: String,
        value: '登录后可以使用完整功能'
      }
    },
  
    data: {
      isLogging: false
    },
  
    methods: {
      // 用户点击登录
      handleLogin() {
        if (this.data.isLogging) return;
        
        this.setData({ isLogging: true });
        const app = getApp();
        
        app.doLoginWithAgreement((isSuccess) => {
          this.setData({ isLogging: false });
          if (isSuccess) {
            this.triggerEvent('loginSuccess');
            wx.showToast({ title: '登录成功', icon: 'success' });
          }
        });
      },
  
      // 用户点击取消
      handleCancel() {
        this.triggerEvent('loginCancel');
      },
  
      // 关闭弹窗
      closeModal() {
        this.triggerEvent('close');
      }
    }
  });