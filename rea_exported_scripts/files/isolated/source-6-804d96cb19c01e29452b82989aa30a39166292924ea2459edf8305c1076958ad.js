
            var search = new URLSearchParams(location.search);
            ta('pageview', {
                u_s: search.get('utm_source'),
                u_m: search.get('utm_medium'),
                u_c: search.get('utm_campaign')
            });

            const startTracking = new Date();

            function setUpSseListener() {
                if (ta.addSseListener && typeof ta.addSseListener === 'function') {
                    let sent3mins = false;
                    let sent7mins = false;
                    let sent30seconds = false;
                    let sent1mins = false;
                    const threeMinutes = 3 * 60 * 1000;
                    const sevenMinutes = 7 * 60 * 1000;
                    const thirtySeconds = 30 * 1000;
                    const oneMinutes = 1 * 60 * 1000;
                    ta.addSseListener((event) => {
                        const currentTimestamp = event.timeStamp;
                        if (!sent30seconds && currentTimestamp >= thirtySeconds) {
                            console.log('Sent ga 30 seconds, the timestamp is: ' + (new Date().valueOf() - startTracking
                                .valueOf()));
                            sent30seconds = true;
                            gtag('event', 'OnSite30Seconds', {
                                'send_to': 'AW-823531084/u7iUCMO-lp8YEMys2IgD'
                            });
                        }
                        if (!sent1mins && currentTimestamp >= oneMinutes) {
                            console.log('Sent ga 1 mins, the timestamp is: ' + (new Date().valueOf() - startTracking
                                .valueOf()));
                            sent1mins = true;
                            gtag('event', 'OnSite1Mins', {
                                'send_to': 'AW-823531084/eB0RCKTwiJ8YEMys2IgD'
                            });
                        }
                        if (!sent3mins && currentTimestamp >= threeMinutes) {
                            console.log('Sent ga 3 mins, the timestamp is: ' + (new Date().valueOf() - startTracking
                                .valueOf()));
                            sent3mins = true;
                            gtag('event', 'OnSite3Mins', {
                                'send_to': 'AW-823531084/3_X7CI3YnYYDEMys2IgD'
                            });
                            if (window.qg) {
                                qg('event', '3min_session');
                            }
                            if (window.fbq) {
                                fbq('track', '3min_session');
                            }
                        }
                        if (!sent7mins && currentTimestamp >= sevenMinutes) {
                            console.log('sent ga 7 mins, the timestamp is: ' + (new Date().valueOf() - startTracking
                                .valueOf()));
                            sent7mins = true;
                            gtag('event', 'OnSite7Mins', {
                                'send_to': 'AW-823531084/krRuCK7exoYDEMys2IgD'
                            });
                            if (window.qg) {
                                qg('event', '7min_session');
                            }
                            if (window.fbq) {
                                fbq('track', '7min_session');
                            }
                        }
                    })
                } else {
                    setTimeout(setUpSseListener, 1000);
                }
            }

            setUpSseListener();
        