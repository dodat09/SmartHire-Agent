$(function () {
    $.ajaxSetup({
        headers: {
            'X-CSRF-TOKEN': $('meta[name="csrf-token"]').attr('content')
        }
    });

});
$('#topbar-event .topbar-close').click(function (event) {
    $('#topbar-event').slideUp('fast');
});
