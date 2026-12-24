
        $(document).ready(function() {
            $('.btn-download-app').click('click', function() {
                window.trackingTopCV?.sendDowloadAppHomepage()
            })
        })

        $(document).on('mouseover', '.tag-diamond-employer-home', function() {
            $(this).closest('a[data-toggle="tooltip"]').tooltip("hide");
        })

        var debounceTaBannerImpression = (function() {
            var waitingBatch = new Set();
            var timer = null;

            return function(bannerName) {
                if (timer) {
                    clearTimeout(timer);
                }
                waitingBatch.add(bannerName);

                timer = setTimeout(function() {
                    ta('WebBannersImpressed', {
                        b_ns: [...waitingBatch]
                    });
                    waitingBatch.clear();
                }, 1000);
            }
        })();

        const trackedBannerNames = new Set();

        function impressBanner(that) {
            var els;
            if (that) {
                els = $(that).find('.ta-banner.slick-active');
            } else {
                els = $('.slick-banners .ta-banner.slick-active');
            }
            els.each(function() {
                var $this = $(this);
                var bannerName = $this.data('banner-name');
                var bannerId = $this.data('banner-id');
                var sendingBannerName = bannerName + '_' + bannerId;
                if (!trackedBannerNames.has(sendingBannerName) && $this.isInViewport()) {
                    trackedBannerNames.add(sendingBannerName);
                    debounceTaBannerImpression(sendingBannerName);
                }
            })
        }

        $('body').on('init afterChange', '.slick-banners', function(event, slick, direction) {
            impressBanner(this);
        }).on('click', '.ta-banner', function(event) {
            var $this = $(this);
            var bannerName = $this.data('banner-name');
            var bannerId = $this.data('banner-id');
            ta('WebBannerClicked', {
                b_ns: [bannerName + '_' + bannerId]
            });
        });

        $(document).on('scroll', function() {
            impressBanner();
        });

    