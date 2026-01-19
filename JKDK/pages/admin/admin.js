const db = wx.cloud.database();

Page({
  data: {
    password: '',
    isLogin: false,
    adminPwd: '123456',
    checkinItems: [],
    isLoading: true
  },

  onLoad() {
    this.setData({ isLogin: false });
  },

  inputPassword(e) {
    this.setData({
      password: e.detail.value
    });
  },

  checkPassword() {
    if (!this.data.password) {
      wx.showToast({ title: '请输入密码', icon: 'none' });
      return;
    }
    if (this.data.password === this.data.adminPwd) {
      this.setData({ isLogin: true });
      wx.showToast({ title: '密码正确，进入后台', icon: 'success' });
      this.loadCheckinItems();
    } else {
      wx.showToast({ title: '密码错误，请重试', icon: 'none' });
      this.setData({ password: '' });
    }
  },

  loadCheckinItems() {
    wx.showLoading({ title: '加载打卡项...' });
    db.collection('checkinItems').get({
      success: (res) => {
        this.setData({ 
          checkinItems: res.data,
          isLoading: false 
        });
        wx.hideLoading();
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({ title: '加载失败', icon: 'none' });
        console.error(err);
        this.setData({ isLoading: false });
      }
    });
  },

  addCheckinItem() {
    wx.showModal({
      title: '新增打卡项',
      editable: true,
      placeholderText: '格式：打卡项名称|分值（如：跑步5公里|0.2）',
      success: (modalRes) => {
        if (modalRes.confirm && modalRes.content) {
          const [itemName, scoreStr] = modalRes.content.split('|');
          if (!itemName || !scoreStr) {
            wx.showToast({ title: '格式错误，请重新输入', icon: 'none' });
            return;
          }
          const score = parseFloat(scoreStr);
          if (isNaN(score)) {
            wx.showToast({ title: '分值必须是数字', icon: 'none' });
            return;
          }
          
          db.collection('checkinItems').add({
            data: {
              itemName,
              score,
              isValid: true,
              createTime: db.serverDate()
            },
            success: () => {
              wx.showToast({ title: '新增成功', icon: 'success' });
              this.loadCheckinItems();
            },
            fail: () => {
              wx.showToast({ title: '新增失败', icon: 'none' });
            }
          });
        }
      }
    });
  },

  refreshCheckinItems() {
    this.loadCheckinItems();
    wx.showToast({ title: '刷新成功', icon: 'success' });
  }
});