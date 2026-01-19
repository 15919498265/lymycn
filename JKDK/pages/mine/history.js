const db = wx.cloud.database();

Page({
  data: {
    historyList: [],
    totalScore: 0,
    isLoading: true
  },

  onLoad() {
    if (!getApp().globalData.hasLogin) {
      this._showLoginPrompt();
      return;
    }
    this.getHistoryRecords();
  },

  _showLoginPrompt() {
    wx.showModal({
      title: '请先登录',
      content: '登录后才能查看历史记录，是否立即登录？',
      confirmText: '立即登录',
      cancelText: '稍后再说',
      success: (res) => {
        if (res.confirm) {
          getApp().doLoginWithAgreement((isSuccess) => {
            if (isSuccess) {
              this.getHistoryRecords();
            }
          });
        } else {
          wx.navigateBack();
        }
      }
    });
  },

  getHistoryRecords() {
    const openid = getApp().globalData.openid;
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    
    wx.showLoading({ title: '加载打卡记录...' });
    
    db.collection('checkinRecords')
      .where({ openid })
      .orderBy('createTime', 'desc')
      .get({
        success: (res) => {
          wx.hideLoading();
          
          const formattedList = this._formatHistoryList(res.data);
          
          // 计算总分
          let total = 0;
          if (res.data && res.data.length > 0) {
            res.data.forEach(record => {
              total += record.totalScore || 0;
            });
          }
          
          this.setData({ 
            historyList: formattedList,
            totalScore: Math.round(total * 100) / 100,
            isLoading: false
          });
        },
        fail: () => {
          wx.hideLoading();
          wx.showToast({ title: '加载记录失败', icon: 'none' });
          this.setData({ isLoading: false });
        }
      });
  },

  _formatHistoryList(list) {
    if (!list || list.length === 0) {
      return [];
    }
    
    return list.map(record => {
      let formattedRecord = { ...record };
      
      if (record.createTime) {
        let dateObj;
        if (record.createTime instanceof Date) {
          dateObj = record.createTime;
        } else if (record.createTime.getTime) {
          dateObj = new Date(record.createTime.getTime());
        } else {
          dateObj = new Date(record.createTime);
        }
        
        if (dateObj && !isNaN(dateObj.getTime())) {
          const year = dateObj.getFullYear();
          const month = String(dateObj.getMonth() + 1).padStart(2, '0');
          const day = String(dateObj.getDate()).padStart(2, '0');
          const hours = String(dateObj.getHours()).padStart(2, '0');
          const minutes = String(dateObj.getMinutes()).padStart(2, '0');
          
          formattedRecord.formattedDate = `${year}-${month}-${day}`;
          formattedRecord.formattedTime = `${hours}:${minutes}`;
        }
      }
      
      if (formattedRecord.totalScore) {
        formattedRecord.totalScore = Math.round(formattedRecord.totalScore * 100) / 100;
      }
      
      return formattedRecord;
    });
  }
});