
        window.lazyFunctions.initTopCategory = async function(element) {
            await window.loadScript('https://static.topcv.vn/v4/plugins/owl-carousel/js/owl.carousel.min.js');
            const topCategoryInstance = new Vue({
                el: '.top-category',
                data: {
                    categories: [],
                },
                async created() {
                    await this.fetchData();
                    const sliderCategory = $('#top-category-carousel').owlCarousel({
                        loop: false,
                        nav: false,
                        dots: false,
                        items: 1,
                        autoplay: false,
                        autoplayTimeout: 3000,
                        stopOnHover: true,
                        autoplayHoverPause: true,
                        margin: 30,
                        onInitialized: function() {
                            window.myLazyLoad.update();
                        }
                    });

                    sliderCategory.on('changed.owl.carousel', function(e) {
                        const items = e.item.count;
                        const item = e.item.index;
                        const size = e.page.size;
                        if (item === 0) {
                            $('.top-category .btn-prev').attr('disabled', 'disabled');
                            $('.top-category .btn-next').removeAttr('disabled');
                        } else if ((items - size) === item) {
                            $('.top-category .btn-next').attr('disabled', 'disabled');
                            $('.top-category .btn-prev').removeAttr('disabled');
                        } else {
                            $('.top-category .btn-next').removeAttr('disabled');
                            $('.top-category .btn-prev').removeAttr('disabled');
                        }
                    });
                    $('.top-category .btn-next').on('click', function() {
                        sliderCategory.trigger('next.owl.carousel');
                    });
                    $('.top-category .btn-prev').on('click', function() {
                        sliderCategory.trigger('prev.owl.carousel');
                    });
                },
                methods: {
                    async fetchData() {
                        const response = await $.ajax({
                            url: 'https://www.topcv.vn/categories/list-top',
                            method: 'get',
                        });
                        if (response.success) {
                            let categories = Object.values(response.data.categories)
                            this.categories.push(...this.chunk(categories, 8));
                        }
                    },
                    chunk(array, size) {
                        if (size < 1) throw new Error('Size must be positive')
                        const result = []
                        for (let i = 0; i < array.length; i += size) {
                            result.push(array.slice(i, i + size))
                        }
                        return result
                    }
                },
            });
        }
    