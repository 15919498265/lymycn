const db = wx.cloud.database();

Page({
  data: {
    hasLogin: false,
    userInfo: {},
    nickName: '未登录',
    userTotalScore: 0,
    userRank: 0,
    rankList: [],
    displayRankList: [],
    pageSize: 10,
    isLoading: true
  },

  onLoad() {
    this.checkLoginStatus();
    this.getRankList();
  },

  onShow() {
    this.checkLoginStatus();
  },

  checkLoginStatus() {
    const globalData = getApp().globalData;
    const userInfo = globalData.userInfo || {};
    
    let nickName = '未登录';
    if (globalData.hasLogin) {
      nickName = userInfo.nickName || userInfo.nickname || userInfo.userName || '微信用户';
    }
    
    this.setData({
      hasLogin: globalData.hasLogin,
      userInfo,
      nickName
    });
    
    if (this.data.hasLogin) {
      this.calcUserTotalScore();
    } else {
      this.setData({ userTotalScore: 0 });
    }
  },

  calcUserTotalScore() {
    const openid = getApp().globalData.openid;
    if (!openid) {
      this.setData({ userTotalScore: 0 });
      return;
    }
    
    db.collection('checkinRecords')
      .where({ openid })
      .get({
        success: (res) => {
          let total = 0;
          if (res.data && res.data.length > 0) {
            res.data.forEach(item => {
              total += parseFloat(item.totalScore) || 0;
            });
          }
          this.setData({ 
            userTotalScore: Math.round(total * 100) / 100 
          });
        },
        fail: (err) => {
          console.error('计算总分失败:', err);
          this.setData({ userTotalScore: 0 });
        }
      });
  },

  getRankList() {
    this.setData({ isLoading: true });
    wx.showLoading({ title: '加载排行榜...' });
    
    db.collection('checkinRecords')
      .get()
      .then(res => {
        wx.hideLoading();
        
        if (!res.data || res.data.length === 0) {
          this.setData({ 
            rankList: [],
            displayRankList: [],
            isLoading: false 
          });
          return;
        }
        
        // 手动计算每个用户的总分并收集用户信息
        const userScores = {};
        res.data.forEach(record => {
          const openid = record.openid;
          if (!userScores[openid]) {
            userScores[openid] = {
              _id: openid,
              totalScore: 0,
              nickName: record.nickName || '微信用户',
              avatarUrl: record.avatarUrl || '/images/default-avatar.png'
            };
          }
          userScores[openid].totalScore += parseFloat(record.totalScore) || 0;
        });
        
        // 转换为数组并排序
        let rankList = Object.values(userScores).map(item => ({
          ...item,
          totalScore: Math.round(item.totalScore * 100) / 100
        }));
        
        rankList.sort((a, b) => b.totalScore - a.totalScore);
        
        this.setData({ 
          rankList: rankList,
          isLoading: false 
        });
        
        this.setDisplayRankList(rankList);
        
        if (this.data.hasLogin) {
          this.calcUserRank(rankList);
        }
      })
      .catch(err => {
        wx.hideLoading();
        console.error('加载排行榜失败:', err);
        wx.showToast({ 
          title: '加载失败，请重试', 
          icon: 'none',
          duration: 2000
        });
        this.setData({ isLoading: false });
      });
  },

  setDisplayRankList(rankList) {
    if (this.data.hasLogin) {
      this.setData({ displayRankList: rankList });
    } else {
      this.setData({ displayRankList: rankList.slice(0, this.data.pageSize) });
    }
  },

  calcUserRank(rankList) {
    const userOpenid = getApp().globalData.openid;
    const userRank = rankList.findIndex(item => item._id === userOpenid) + 1;
    this.setData({ 
      userRank: userRank > 0 ? userRank : '未上榜'
    });
  },

  goLogin() {
    if (getApp().globalData.hasLogin) return;
    
    getApp().checkLoginBeforeAction('查看完整排行榜', (isSuccess) => {
      if (isSuccess) {
        this.checkLoginStatus();
        this.getRankList();
      }
    });
  }
});