
    window.supportTicket = null;
    var stAjaxLock = false;
    $(document).ready(function() {
        const today = new Date().toISOString().split('T')[0]
        if (localStorage.getItem("user-dismiss-banner-marketing-fixed-sidebar") !== today) {
            $('.banner-marketing-fixed-sidebar').addClass("display-block");
        }

        window.supportTicket = new Vue({
            el: '#support-ticket-root',
            data: {
                state: 'close',
                showFloatMessage: false,
                type: '',
            },
            mounted: function() {
                setTimeout(function() {
                    let hiddenFloatMessage = localStorage.getItem("hiddenFloatMessage");
                    if (!hiddenFloatMessage) {
                        supportTicket.showFloatMessage = true;
                    }
                }, 15000);
            },
            updated() {
                this.$nextTick(function() {
                    window.myLazyLoad.update();
                })
            },
            methods: {
                hideFloatingMessage() {
                    this.showFloatMessage = false;
                    localStorage.setItem("hiddenFloatMessage", true);
                },
                toggle: function() {
                    window.antiScam?.closeModal();

                    if (this.state == 'close') {
                        this.state = 'open';
                    } else {
                        this.state = 'close';
                    }
                },
                closeModal() {
                    this.state = 'close';
                },
                showModal: function(selector) {
                    $('body').css('overflow', 'hidden');
                    $(selector).show();
                    $('#support-ticket-modal-wraper').show();
                },
                hideModal: function() {
                    $('.support-ticket-modal').hide();
                    $('#support-ticket-modal-wraper').hide();
                    $('body').css('overflow', 'auto');
                },
                resetFrmSubmitTicket: function() {
                    $('#frmSubmitTicket')[0].reset();
                    this.type = '';
                },
                showFrmSubmitRequest: function(type) {
                                            showLoginPopup()
                        this.toggle()
                                    },
                validateFrmSubmitRequest: function() {
                    var fullname = $('#st-fullname').val().trim();
                    var email = $('#st-email').val().trim();
                    var phone = $('#st-phone').val().trim();
                    var type = $('#st-type').val().trim();
                    var package = $('#st-package').val().trim();
                    var content = $('#st-content').val().trim();
                    if (fullname == '') {
                        alert('Bạn chưa nhập Họ tên.');
                        return false;
                    }
                    if (email == '') {
                        alert('Bạn chưa nhập Email.');
                        return false;
                    }
                    if (phone == '') {
                        alert('Bạn chưa nhập Số điện thoại.');
                        return false;
                    }
                    if (type == '') {
                        alert('Bạn chưa chọn Vấn đề cần hỗ trợ.');
                        return false;
                    }
                    if (type ==
                        '3'
                    ) {
                        if (package == '') {
                            alert('Bạn chưa chọn Gói dịch vụ.');
                            return false;
                        }
                    }
                    if (content == '') {
                        alert('Bạn chưa nhập Mô tả vấn đề cần hỗ trợ.');
                        return false;
                    }
                    return true;
                },
                submitRequest: function() {
                    if (!this.validateFrmSubmitRequest()) return false;
                    if (stAjaxLock) return false
                    stAjaxLock = true;
                    var data = $('#frmSubmitTicket').serialize();
                    $.ajax({
                        url: 'https://www.topcv.vn/support-ticket/ajax-submit-request',
                        data: data,
                        type: 'post',
                        success: function(response) {
                            isRequesting = false;
                            if (response.status == 1) {
                                $('#modalSubmitTicket').hide();
                                $('#modalSubmitTicketSuccess').show();
                            } else {
                                alert(response.message);
                            }
                            stAjaxLock = false;
                        },
                        error: function(e) {
                            alert(
                                'Rất tiếc, đã có lỗi xảy ra. Bạn vui lòng làm mới trang web và thử lại'
                            );
                            stAjaxLock = false;
                        }
                    });
                }
            }
        });

        $('#button-float-tet').on('click', function() {
            window.trackingTopCV?.clickTetcampaignFloatIcon()
        })

        $.ajax({
            url: "https://www.topcv.vn/viec-lam-da-luu-ajax",
            type: "GET",
            dataType: "json",
            success: function (response) {
                const savedJobs = response?.data?.saved_jobs || {};
                const totalSavedJob = savedJobs?.total || 0;
                const savedJobIconHelperElement = $('#save-job-helper');
                const savedJobCountEle = $('.save-job-helper__job-count');

                savedJobIconHelperElement.attr('data-saved-job-count', totalSavedJob);
                const totalSavedJobCountText = totalSavedJob > 99 ? '99+' : totalSavedJob;
                savedJobCountEle.text(totalSavedJobCountText);
            },
            error: function (xhr, status, error) {
                console.error("Error fetching saved jobs:", error);
            }
        });

        $('save-job-helper__icon-wrapper').on('click', () => {
            window.supportTicket?.closeModal();
            window.antiScam?.closeModal();
        });

        $('.banner-marketing-fixed-sidebar__close').on('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            $('.banner-marketing-fixed-sidebar').removeClass('display-block');
            localStorage.setItem("user-dismiss-banner-marketing-fixed-sidebar", new Date().toISOString().split('T')[0]);
        });

        $(".banner-marketing-fixed-sidebar").on('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            $('.banner-marketing-fixed-sidebar').removeClass('display-block');
            localStorage.setItem("user-dismiss-banner-marketing-fixed-sidebar", new Date().toISOString().split('T')[0]);
            const targetUrl = $(e.currentTarget).attr('href');

            if (targetUrl) {
                window.open(targetUrl, '_blank');
            }
        });
    });
