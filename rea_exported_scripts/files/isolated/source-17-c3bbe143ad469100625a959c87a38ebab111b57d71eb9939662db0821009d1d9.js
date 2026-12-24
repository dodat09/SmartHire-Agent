
        var bannerVipCompany = new Vue({
            el: '#section-banner-vip-company',
            data: {
                isReplace: false,
                bannerVipCompanies: [],
                bannerVipCompaniesConfig: [{"id":825,"title":"Banner Shinhan","link":"https:\/\/www.topcv.vn\/brand\/nganhangtnhhmtvshinhan?id=243531","image_url":"https:\/\/cdn-new.topcv.vn\/unsafe\/https:\/\/static.topcv.vn\/banners\/lvUCgcunqKGTfX4utbH8ZA4T1r5pKamv_1792036908____a7604195e85fdefe21252002f634c44c.jpg"},{"id":820,"title":"Banner MB","link":"https:\/\/careers.mbbank.com.vn\/list-of-posts?name=1-3%20n%C4%83m%20kinh%20nghi%E1%BB%87m&city=TX101","image_url":"https:\/\/cdn-new.topcv.vn\/unsafe\/https:\/\/static.topcv.vn\/banners\/ScT9fOL6jPOIFch7Noh2BeXHDyEN8yGZ_1790044618____69bdb95df1364113021f85babdd04a0d.jpg"},{"id":823,"title":"Banner Jollibee","link":"https:\/\/www.topcv.vn\/cong-ty\/cong-ty-tnhh-jollibee-viet-nam\/248733.html","image_url":"https:\/\/cdn-new.topcv.vn\/unsafe\/https:\/\/static.topcv.vn\/banners\/3yrau6TI88x7rklqbSg6fCcjnZIGHOSD_1791344064____c33ce64cda218b910deb67ceaaed8d2f.jpg"},{"id":829,"title":"Banner VJ","link":"https:\/\/jobs.vietjetair.com\/Jobs\/Category\/2?topcv-vj-vi&cpm&pmax_vietjetcareers2026_pa_topbanner_0926awo_news-allroutes-cabincrew-jobfair-kv-3009_career2026_cpm_dom","image_url":"https:\/\/cdn-new.topcv.vn\/unsafe\/https:\/\/static.topcv.vn\/banners\/Aj1zE9C28XwOEQlcg1s3dwxTt4HVZnux_1792113940____9e5540ea005f90d31176f9c836b7782a.jpg"}],
                trackedBanners: new Set(),
                isLoading: true
            },
            methods: {
                replaceBanner() {
                    this.bannerVipCompanies = this.bannerVipCompaniesConfig;
                },
                loadBanner() {
                    let self = this;
                    let distance = $('#section-banner-vip-company').offset().top,
                        $window = $(window);
                    let windowHeight = $(window).height();
                    distance -= 50; // Load trước khi cuộn tới 50px
                    if ($window.scrollTop() + windowHeight >= distance) {
                        if (!self.isReplace) {
                            self.isReplace = true;
                            self.replaceBanner();
                            this.isLoading = false
                        }
                    }
                }
            },
            mounted() {
                this.loadBanner();
                $(window).scroll(() => {
                    this.loadBanner();
                });
            },
            updated() {
                var $banners = $('.banner-vip-companies');
                // Chỉ dựng slider khi có từ 2 banner trở lên (MB Life + banner VIP), 1 banner thì hiển thị tĩnh.
                if (this.isReplace && $banners.children('.banner-vip-company').length > 1
                    && !$banners.hasClass('slick-initialized')) {
                    // Đưa banner MB Life vào vị trí ngẫu nhiên giữa các banner VIP (giữ nguyên node để không mất tracking impression).
                    var $mbLife = $banners.children('.banner-vip-company[data-type="mb_life"]');
                    var $vipBanners = $banners.children('.banner-vip-company').not($mbLife);
                    var mbLifeIndex = Math.floor(Math.random() * ($vipBanners.length + 1));
                    if ($mbLife.length && mbLifeIndex < $vipBanners.length) {
                        $mbLife.insertBefore($vipBanners.eq(mbLifeIndex));
                    }
                    $banners.slick({
                        dots: true,
                        speed: 500,
                        arrows: true,
                        autoplay: true,
                        autoplaySpeed: 5000,
                    });
                }
                // Ảnh banner VIP dùng data-src, cần update lazyload kể cả khi không dựng slider.
                if (this.bannerVipCompanies.length > 0) {
                    window.myLazyLoad.update();
                }
            }
        });
    