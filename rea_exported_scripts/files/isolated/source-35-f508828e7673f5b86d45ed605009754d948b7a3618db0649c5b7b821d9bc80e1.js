
var bellNotification = new Vue({
    el: "#bell-container",
    data () {
        return {
            logedin: false,
            loading: false,
            messaging: {},
            isActive: true,
            showTooltip: false,
            permission: '',
            token: '',
            browserSupport: true,
            isOpera: false,
            isEdge: false,
            isChrome: false,
            isExplorer: false,
            isFirefox: false,
            isSafari: false,
        };
    },
    methods: {
        detectBrowser() {
            this.isOpera = !!window.opera || navigator.userAgent.indexOf(' OPR/') >= 0;
            this.isEdge = navigator.userAgent.indexOf("Edge") > -1;
            this.isChrome = !!window.chrome && !this.isOpera && !this.isEdge;
            this.isExplorer= typeof document !== 'undefined' && !!document.documentMode && !this.isEdge;
            this.isFirefox = typeof window.InstallTrigger !== 'undefined';
            this.isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
        },

        getBrowserInfo(){
            var ua=navigator.userAgent,tem,M=ua.match(/(opera|chrome|safari|firefox|msie|trident(?=\/))\/?\s*(\d+)/i) || [];
            if(/trident/i.test(M[1])){
                tem=/\brv[ :]+(\d+)/g.exec(ua) || [];
                return {name:'IE ',version:(tem[1]||'')};
                }
            if(M[1]==='Chrome'){
                tem=ua.match(/\bOPR\/(\d+)/)
                if(tem!=null)   {return {name:'Opera', version:tem[1]};}
                }
            M=M[2]? [M[1], M[2]]: [navigator.appName, navigator.appVersion, '-?'];
            if((tem=ua.match(/version\/(\d+)/i))!=null) {M.splice(1,1,tem[1]);}
            return {
              name: M[0],
              version: M[1]
            };
        },
        toggleTooltip () {
            this.showTooltip = !this.showTooltip;
            if (this.showTooltip) {
                this.$nextTick(function () {
                    if ($('#noti-guide-image').length > 0 && $('#noti-guide-image').attr('bind-src')) {
                        $('#noti-guide-image').attr('src', $('#noti-guide-image').attr('bind-src'));
                        $('#noti-guide-image').removeAttr('bind-src');
                    }
                });
            }
        },

        stopPropagation(event) {
            event.stopPropagation()
        },

        async updateDeviceStatus(status) {
            this.loading = true;
            try {
                let currentToken = await this.messaging.getToken();
                let result = await $.ajax({
                    url: 'https://www.topcv.vn/notification/update-device-status',
                    type: 'POST',
                    dataType: 'json',
                    data: {
                        status: status,
                        token: currentToken
                    },
                })
                this.isActive = result.active;
            } catch (err) {
                throw err;
            }
            this.loading = false;
        },

        getPermission() {
            if (!("Notification" in window)) {
                console.log("This browser does not support system notifications");
                this.browserSupport = false;
            } else {
                this.permission = Notification.permission;
            }
        },

        setCookie(name,value,days) {
            var expires = "";
            if (days) {
                var date = new Date();
                date.setTime(date.getTime() + (days*24*60*60*1000));
                expires = "; expires=" + date.toUTCString();
            }
            document.cookie = name + "=" + (value || "")  + expires + "; path=/";
        },

        getCookie(name) {
            var nameEQ = name + "=";
            var ca = document.cookie.split(';');
            for (var i=0; i < ca.length; i++) {
                var c = ca[i];
                while (c.charAt(0)==' ') c = c.substring(1,c.length);
                if (c.indexOf(nameEQ) == 0) return c.substring(nameEQ.length,c.length);
            }
            return null;
        },

        eraseCookie(name) {
            document.cookie = name+'=; Max-Age=-99999999;';
        },

        allowNoti() {
            this.requestPermission();
            this.hidePopover();
        },

        cancelNoti() {
            this.hidePopover();
            this.setCookie('not_show_noti', true, 7);
        },

        showPopover() {
            if (this.isSafari) {
                return ;
            }
            if (this.permission == 'default' && this.logedin) {
                if (!this.getCookie('not_show_noti')) {
                    $("#topcv-popover-container").addClass('slide-down');
                }
            }
        },

        hidePopover() {
            $("#topcv-popover-container").removeClass('slide-down');
        },

        requestPermission() {
            if (this.isSafari) {
                this.toggleTooltip();
                return;
            }
            if (this.permission === "granted" || this.permission === "denied" ) {
                this.toggleTooltip();
            } else {
                Notification.requestPermission((permission) => {
                    if (permission === "granted") {
                        var notification = new Notification("Cảm ơn bạn đã đăng ký nhận thông báo từ TOPCV");
                        this.attachTokenToUser()
                        this.isActive = true;
                    }
                    this.getPermission();
                    this.showTooltip = false;
                });
            }
        },

        async getDeviceStatus() {
            try {
                try {
                    let currentToken = await this.messaging.getToken();
                    if (currentToken == null) {
                        return null;
                    }
                    let result = await $.ajax({
                        url: 'https://www.topcv.vn/notification/get-device-status' + '?token=' + currentToken,
                        type: 'GET',
                        dataType: 'json',
                    })
                    this.isActive = result.active;
                } catch (err) {
                    console.log('Cant not get token');
                    return;
                }

            } catch (err) {
                throw err
            }

        },

        async attachTokenToUser() {
            try {
                let currentToken = await this.messaging.getToken();
                if (currentToken == null) {
                    return null;
                }
                this.token = currentToken;
                let device = this.getBrowserInfo()
                try {
                    let result = await $.ajax({
                        url: 'https://www.topcv.vn/notification/add-device',
                        type: 'POST',
                        dataType: 'json',
                        data: {
                            token: currentToken,
                            device_name: device.name,
                            device_version: device.version,
                            _token: 'wDfMn74ThBQvkfYuuovsQDtWzG64V3Mm1RHwA0rn'
                        }
                    })
                } catch (err) {
                    throw err
                }
            } catch (err) {
                console.log('Can\'t get Token');
                return;
            }

        },

        isVisible() {
            var vis = (function(){
                var stateKey, eventKey, keys = {
                    hidden: "visibilitychange",
                    webkitHidden: "webkitvisibilitychange",
                    mozHidden: "mozvisibilitychange",
                    msHidden: "msvisibilitychange"
                };
                for (stateKey in keys) {
                    if (stateKey in document) {
                        eventKey = keys[stateKey];
                        break;
                    }
                }
                return function(c) {
                    if (c) document.addEventListener(eventKey, c);
                    return !document[stateKey];
                }
            })();
            return vis();
        }

    },

    created() {
        sessionStorage.setItem('is_at_least_one_tab_open', 1);
        if (navigator && navigator.serviceWorker) {
            navigator.serviceWorker.addEventListener('message', function (event) {
                // custom sk click noti firebase
                if (event.data.isFirebaseMessaging && event.data.messageType === 'notification-clicked' &&
                event.data.notification && event.data.notification.click_action && sessionStorage.getItem('is_at_least_one_tab_open')) {
                window.open(event.data.notification.click_action);
                }
            });
        }
        this.detectBrowser();
        this.getPermission();
        try {
            var firebaseConfig = {
                apiKey: "AIzaSyAxfiqmPAe7AUywT2LgpDBHsYUejJcR1l8",
                authDomain: "topcv-firebase-production.firebaseapp.com",
                databaseURL: "https://topcv-firebase-production.firebaseio.com",
                projectId: "topcv-firebase-production",
                storageBucket: "",
                messagingSenderId: "856359690731",
                appId: "1:856359690731:web:93a93cead8a22fc5"
            };
                  // Initialize Firebase
            firebase.initializeApp(firebaseConfig);

            this.messaging = firebase.messaging();
            this.messaging.usePublicVapidKey("BFYa7DSJZU85c4mtXSe_0GlwQquQTKi_8Z0CbRpDduw1zxQs6HIqefqBPd3bAhvJDN1AQR_pzlIcoswfJYP3v9I");

            this.messaging.onMessage((payload) => {
                if (this.isVisible()) {
                    var options = {
                        "image": payload.notification.image,
                        "icon": payload.notification.icon,
                        "body": payload.notification.body
                    }
                    var noti = new Notification(payload.notification.title, options);
                    noti.onclick = function() {
                        window.open(payload.notification.click_action)
                    }
                }
            });
        } catch (err) {
            console.log('browser not support FCM')
        }
    },
    beforeMount() {
        this.attachTokenToUser();
        this.getDeviceStatus();
    },
    mounted() {
        this.showPopover();
    }
})

$(window).click(function() {
    bellNotification.showTooltip = false;
});

$('#bell-container').click(function(event){
    event.stopPropagation();
});

