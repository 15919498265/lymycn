const db = wx.cloud.database();
const _ = db.command;

Page({
  data: {
    checkinItems: [
      { _id: '1', itemName: '睡足7小时(23点前入睡)', score: 0.1 },
      { _id: '2', itemName: '熬夜到12点后入睡', score: -0.1 },
      { _id: '3', itemName: '生闷气/与人争吵', score: -0.12 },
      { _id: '4', itemName: '早餐吃水果/鸡蛋', score: 0.08 },
      { _id: '5', itemName: '久坐超过8小时', score: -0.05 },
      { _id: '6', itemName: '每天运动30分钟', score: 0.15 },
      { _id: '7', itemName: '喝够2000ml水', score: 0.05 },
      { _id: '8', itemName: '吃油炸食品/甜品', score: -0.08 },
      { _id: '9', itemName: '阅读30分钟以上', score: 0.1 },
      { _id: '10', itemName: '刷短视频超过2小时', score: -0.1 },
      { _id: '11', itemName: '完成当日计划任务', score: 0.2 },
      { _id: '12', itemName: '熬夜玩手机', score: -0.15 }
    ],
    selectedItems: {},
    totalScore: 0,
    todayCheckedItems: [],
    todayRecordId: '',
    hasCheckinToday: false,
    isLoading: true
  },

  onLoad() {
    this.loadCheckinItems();
    this.checkCheckinToday();
  },

  onShow() {
    this.checkCheckinToday();
  },

  loadCheckinItems() {
    db.collection('checkinItems').where({ isValid: true }).get({
      success: (res) => {
        if (res.data.length > 0) {
          this.setData({ 
            checkinItems: res.data,
            isLoading: false 
          });
        } else {
          this.setData({ isLoading: false });
        }
      },
      fail: (err) => {
        console.log('云数据库加载事项失败', err);
        this.setData({ isLoading: false });
      }
    });
  },

  checkCheckinToday() {
    const openid = getApp().globalData.openid;
    if (!openid) {
      this.setData({ isLoading: false });
      return;
    }

    const today = this._getFormattedDate();
    db.collection('checkinRecords').where({
      openid: openid,
      date: today
    }).get({
      success: (res) => {
        if (res.data.length > 0) {
          const record = res.data[0];
          const checkedIds = record.selectedItems.map(item => item.itemId);
          this.setData({
            todayCheckedItems: checkedIds,
            todayRecordId: record._id,
            hasCheckinToday: true,
            totalScore: record.totalScore || 0,
            isLoading: false
          });
        } else {
          this.setData({ 
            todayCheckedItems: [],
            todayRecordId: '',
            hasCheckinToday: false,
            totalScore: 0,
            isLoading: false 
          });
        }
      },
      fail: (err) => {
        console.log('查询今日打卡记录失败', err);
        this.setData({ isLoading: false });
      }
    });
  },

  _getFormattedDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  onSelectYes(e) {
    if (!this._checkLoginAndAlert()) return;
    
    const { id, score } = e.currentTarget.dataset;
    
    if (this.data.todayCheckedItems.includes(id)) {
      wx.showToast({ title: '该事项今日已打卡', icon: 'none' });
      return;
    }

    const selectedItems = { ...this.data.selectedItems };
    selectedItems[id] = { 
      isYes: true, 
      score: parseFloat(score) 
    };
    this.setData({ selectedItems }, () => {
      this.calcTotal();
    });
  },

  onSelectNo(e) {
    if (!this._checkLoginAndAlert()) return;
    
    const { id, score } = e.currentTarget.dataset;
    
    if (this.data.todayCheckedItems.includes(id)) {
      wx.showToast({ title: '该事项今日已打卡', icon: 'none' });
      return;
    }

    const selectedItems = { ...this.data.selectedItems };
    selectedItems[id] = { 
      isYes: false, 
      score: -parseFloat(score) 
    };
    this.setData({ selectedItems }, () => {
      this.calcTotal();
    });
  },

  _checkLoginAndAlert() {
    if (!getApp().globalData.hasLogin) {
      getApp().checkLoginBeforeAction('选择打卡事项', () => {
        // 登录成功后的回调
      });
      return false;
    }
    return true;
  },

  calcTotal() {
    let tempTotal = 0;
    Object.keys(this.data.selectedItems).forEach(id => {
      tempTotal += this.data.selectedItems[id].score;
    });
    const total = this.data.totalScore + tempTotal;
    this.setData({ totalScore: Math.round(total * 100) / 100 });
  },

  submitCheckin() {
    if (!getApp().globalData.hasLogin) {
      getApp().checkLoginBeforeAction('提交打卡', () => {
        this._submitCheckinInternal();
      });
      return;
    }
    
    this._submitCheckinInternal();
  },

  _submitCheckinInternal() {
    const selectedIds = Object.keys(this.data.selectedItems);
    if (selectedIds.length === 0) {
      wx.showToast({ title: '请选择至少一个事项', icon: 'none' });
      return;
    }

    const openid = getApp().globalData.openid;
    const userInfo = getApp().globalData.userInfo;
    const today = this._getFormattedDate();
    
    console.log('提交打卡 - 用户信息:', userInfo);
    
    if (!userInfo || !userInfo.avatarUrl || !userInfo.nickName) {
      wx.showModal({
        title: '用户信息不完整',
        content: '需要重新获取您的微信信息才能打卡',
        confirmText: '重新授权',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            getApp().forceReLogin((success) => {
              if (success) {
                this._submitCheckinInternal();
              }
            });
          }
        }
      });
      return;
    }
    
    wx.showLoading({ title: '提交中...' });

    const submitItems = selectedIds.map(id => {
      const item = this.data.checkinItems.find(i => i._id === id);
      if (!item) return null;
      return {
        itemId: id,
        itemName: item.itemName,
        score: item.score,
        isYes: this.data.selectedItems[id].isYes
      };
    }).filter(item => item !== null);

    // 确保保存正确的用户信息
    const nickName = userInfo.nickName || '微信用户';
    const avatarUrl = userInfo.avatarUrl || '';

    console.log('保存的用户信息:', { nickName, avatarUrl });

    if (this.data.todayRecordId) {
      db.collection('checkinRecords').doc(this.data.todayRecordId).update({
        data: {
          selectedItems: _.push(submitItems),
          totalScore: this.data.totalScore,
          nickName: _.set(nickName),
          avatarUrl: _.set(avatarUrl),
          updateTime: db.serverDate()
        },
        success: () => {
          wx.hideLoading();
          wx.showToast({ title: '补充打卡成功', icon: 'success' });
          const newCheckedItems = [...this.data.todayCheckedItems, ...selectedIds];
          this.setData({
            todayCheckedItems: newCheckedItems,
            selectedItems: {}
          });
        },
        fail: (err) => {
          wx.hideLoading();
          wx.showToast({ title: '提交失败', icon: 'none' });
          console.log('补充打卡失败', err);
        }
      });
    } else {
      db.collection('checkinRecords').add({
        data: {
          openid: openid,
          date: today,
          selectedItems: submitItems,
          totalScore: this.data.totalScore,
          nickName: nickName,
          avatarUrl: avatarUrl,
          createTime: db.serverDate(),
          updateTime: db.serverDate()
        },
        success: (res) => {
          wx.hideLoading();
          wx.showToast({ title: '打卡成功', icon: 'success' });
          this.setData({
            todayCheckedItems: selectedIds,
            todayRecordId: res._id,
            hasCheckinToday: true,
            selectedItems: {}
          });
        },
        fail: (err) => {
          wx.hideLoading();
          wx.showToast({ title: '提交失败', icon: 'none' });
          console.log('首次打卡失败', err);
        }
      });
    }
  }
});