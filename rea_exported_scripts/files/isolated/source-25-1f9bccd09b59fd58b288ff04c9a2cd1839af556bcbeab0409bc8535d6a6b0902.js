
    document.addEventListener('mousemove', loadGoogleAuth);
    document.addEventListener('keydown', loadGoogleAuth);

    function handleCredentialResponse(response) {
        ajaxLoginWithSocial({
            accessToken: response.credential,
            type: 'google',
        })
    }

    function loadGoogleAuth() {
        if (document.querySelector(`script[src="https://accounts.google.com/gsi/client"]`)) {
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        document.head.appendChild(script);
        document.removeEventListener('mousemove', loadGoogleAuth);
        document.removeEventListener('keydown', loadGoogleAuth);
    }

    function ajaxLoginWithSocial({
        accessToken,
        type
    }) {
        const http = new XMLHttpRequest();
        const params = {
            access_token: accessToken,
            type,
            _token: document.querySelector('meta[name="csrf-token"]').getAttribute('content')
        };
        http.open('POST', "https://www.topcv.vn/login-with-social", true);
        http.setRequestHeader('Content-Type', 'application/json;charset=UTF-8');
        http.setRequestHeader('Accept', 'application/json');
        http.onreadystatechange = function() {
            try {
                const response = JSON.parse(http.response);
                if (http.readyState == 4 && http.status == 200 && response.status == 'success') {
                    window.location.reload();
                }
            } catch (e) {
                console.log(e);
            }
        }
        http.send(JSON.stringify(params));
    }
