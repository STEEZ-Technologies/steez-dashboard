// Positions are the permanent keys assigned by the website-copy migration.
// Removing an entry never renumbers the entries that follow it.
type Section = [start: number, name: string, chinese: string];
export const kawadaSections: Record<string, Section[]> = {
  home: [[0,"Opening banner","首页横幅"],[4,"Product range","产品系列"],[6,"Product carousel","产品轮播"],[12,"Pad layers","产品结构"],[28,"Manufacturing figures","制造数据"],[36,"Topsheet comparison","面层对比"],[48,"Absorbent core","吸收芯体"],[51,"OEM process","代工流程"],[66,"Innovation highlights","创新亮点"],[80,"Export markets","出口市场"],[88,"Partners & testimonials","合作伙伴与评价"],[96,"News links","新闻链接"]],
  "about-us": [[0,"Company at a glance","公司概况"],[9,"Company profile","公司简介"],[12,"Production sites","生产基地"],[22,"Materials & construction","材料与结构"],[35,"Sample approval","样品确认"],[48,"Company history","公司历程"],[63,"Safety & quality","安全与质量"],[72,"Contact invitation","联系邀请"]],
  products: [[0,"Collection introduction","产品系列介绍"],[2,"Manufacturing links","制造相关链接"]],
  "oem-odm": [[0,"Opening banner","页面横幅"],[4,"OEM & ODM services","OEM 与 ODM 服务"],[17,"Manufacturing process","制造流程"],[55,"Production facilities","生产设施"],[69,"Product options","产品选项"],[87,"Pantyliner options","护垫选项"],[103,"Incontinence options","失禁垫选项"],[119,"Period pants options","经期裤选项"],[135,"Service & quality","服务与质量"],[144,"Certifications","认证"],[155,"Frequently asked questions","常见问题"]],
  innovation: [[0,"Overview","概览"],[4,"Suspended three-core structure","悬空三片式芯体结构"],[9,"Central raised core structure","中央凸起芯体结构"],[20,"Period underwear","经期裤"],[29,"Laboratory testing","实验室检测"],[67,"Materials & sustainability","材料与可持续性"],[78,"Factory gallery","工厂图库"]],
  news: [[0,"News filters","新闻筛选"],[6,"Upcoming exhibition","即将举办的展会"],[14,"News articles","新闻文章"],[30,"Recent exhibitions","近期展会"],[35,"CIDPEX exhibition","CIDPEX 展会"]],
  "contact-us": [[0,"Contact introduction","联系介绍"],[4,"Inquiry form","询盘表单"],[10,"Product interests","产品意向"],[24,"Order volume","订购数量"],[31,"Special functions","特殊功能"],[36,"Message & consent","留言与授权"],[42,"Factory address & map","工厂地址与地图"],[50,"Buyer questions","采购常见问题"]],
  catalogue: [[0,"Catalogue introduction","目录介绍"],[3,"Navigation & download","导航与下载"],[5,"Catalogue reader","目录阅读器"]],
  privacy: [[0,"Notice introduction","声明介绍"],[3,"Contents","目录"],[17,"Data collection","数据收集"],[25,"Processing & retention","处理与保留"],[33,"Rights & safeguards","权利与保护"],[41,"Updates & contact","更新与联系"],[45,"Policy links","政策链接"]],
  terms: [[0,"Terms introduction","条款介绍"],[3,"Contents","目录"],[13,"Website use","网站使用"],[19,"Products & orders","产品与订单"],[23,"Downloads & disputes","下载与争议"],[29,"Changes & contact","变更与联系"],[33,"Policy links","政策链接"]],
  cookies: [[0,"Notice introduction","声明介绍"],[3,"Contents","目录"],[11,"Storage inventory","存储清单"],[21,"Browser storage","浏览器存储"],[29,"Tracking & controls","跟踪与控制"],[33,"Review & contact","审核与联系"],[37,"Policy links","政策链接"]],
};
