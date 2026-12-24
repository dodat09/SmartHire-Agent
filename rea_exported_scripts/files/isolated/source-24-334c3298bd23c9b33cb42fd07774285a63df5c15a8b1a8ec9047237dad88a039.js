
    document.addEventListener('DOMContentLoaded', function() {
        setInterval(trackingGa, 1000);
    });

    function trackingGa() {
        const cookie = getCookie();

        try {
            const gaTracking = JSON.parse(decodeURIComponent(cookie?.tcv_backend_ga_tracking ?? '{}'));
            if (gaTracking.event) {
                if (window.dataLayer) {
                    dataLayer.push({
                        'event': gaTracking.event,
                        ...gaTracking.payload,
                    })
                }
                document.cookie = "tcv_backend_ga_tracking=;expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/"
            }
        } catch (e) {
            console.error(e);
        }
    }

    function getCookie() {
        return document.cookie.split('; ').reduce((prev, current) => {
            const [name, ...value] = current.split('=');
            prev[name] = value.join('=');
            return prev;
        }, {});
    }
