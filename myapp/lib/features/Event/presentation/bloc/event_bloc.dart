import 'package:flutter_bloc/flutter_bloc.dart';
import '../../domain/usecase/ createEventusecase.dart';
import '../../domain/usecase/deleteEventusecase.dart';
import '../../domain/usecase/getallEventsusecase.dart';
import '../../domain/usecase/updateEventusecase.dart';
import '../../domain/usecase/searchEventusecase.dart';
import '../../domain/entities/event.dart';
import './event_state.dart';
import '../../../auth/data/datasource/saved_events_datasource.dart';
part 'event_event.dart';

class EventBloc extends Bloc<EventEvent, EventState> {
  final Createeventusecase createEvent;
  final Deleteeventusecase deleteEvent;
  final Updateeventusecase updateEvent;
  final Searcheventusecase searchEvent;
  final Getalleventsusecase getAllEvents;
  final SavedEventsDatasource _savedDs = SavedEventsDatasource();

  EventBloc({
    required this.createEvent,
    required this.deleteEvent,
    required this.updateEvent,
    required this.searchEvent,
    required this.getAllEvents,
  }) : super(EventInitial()) {
    on<CreateEvent>(_onCreateEvent);
    on<Addtocart>(_onAddToCart);
    on<Removefromcart>(_onRemoveFromCart);
    on<DeleteEvent>(_onDeleteEvent);
    on<UpdateEvent>(_onUpdateEvent);
    on<GetAllEvents>(_onGetAllEvents);
    on<SearchEvent>(_onSearchEvent);
    on<LoadSavedEvents>(_onLoadSavedEvents);
  }

  Future<void> _onCreateEvent(CreateEvent event, Emitter<EventState> emit) async {
    emit(EventLoading());
    try {
      final newEvent = await createEvent.createEvent(Event(
        title: event.title,
        location: event.location,
        category: event.category,
        image: event.image,
        organizer: event.organizer,
        startDate: event.startDate,
        endDate: event.endDate,
      ));
      emit(EventCreated(newEvent));
    } catch (error) {
      emit(EventFailure(error.toString()));
    }
  }

  Future<void> _onDeleteEvent(DeleteEvent event, Emitter<EventState> emit) async {
    emit(EventLoading());
    try {
      await deleteEvent.deleteEvent(event.id);
      emit(EventDeleted(event.id));
    } catch (error) {
      emit(EventFailure(error.toString()));
    }
  }

  Future<void> _onUpdateEvent(UpdateEvent event, Emitter<EventState> emit) async {
    emit(EventLoading());
    try {
      final updatedEvent = await updateEvent.updateEvent(
        event.id,
        Event(
          id: event.id,
          title: event.title,
          location: event.location,
          category: event.category,
          image: event.image,
          organizer: event.organizer,
          startDate: event.startDate,
          endDate: event.endDate,
        ),
      );
      emit(EventUpdated(updatedEvent));
    } catch (error) {
      emit(EventFailure(error.toString()));
    }
  }

  Future<void> _onGetAllEvents(GetAllEvents event, Emitter<EventState> emit) async {
    emit(EventLoading());
    try {
      final events = await getAllEvents.getallEvent('');
      final cart = state is EventLoaded ? (state as EventLoaded).cart : <Event>[];
      emit(EventLoaded(events: events, cart: cart));
    } catch (error) {
      emit(EventFailure(error.toString()));
    }
  }

  Future<void> _onSearchEvent(SearchEvent event, Emitter<EventState> emit) async {
    emit(EventLoading());
    try {
      final events = await searchEvent.searchEvent(
        title: event.title,
        location: event.location,
        category: event.category,
        organizer: event.organizer,
        startDate: event.startDate,
        endDate: event.endDate,
      );
      final cart = state is EventLoaded ? (state as EventLoaded).cart : <Event>[];
      emit(EventLoaded(events: events, cart: cart));
    } catch (error) {
      emit(EventFailure(error.toString()));
    }
  }

  Future<void> _onAddToCart(Addtocart event, Emitter<EventState> emit) async {
    if (state is EventLoaded) {
      final currentState = state as EventLoaded;
      final alreadySaved = currentState.cart.any((e) => e.id == event.event.id);
      if (alreadySaved) return;
      try {
        if (event.event.id != null) {
          await _savedDs.saveEvent(event.event.id!, event.token);
        }
      } catch (_) {}
      final updatedCart = List<Event>.from(currentState.cart)..add(event.event);
      emit(EventLoaded(events: currentState.events, cart: updatedCart));
    }
  }

  Future<void> _onRemoveFromCart(Removefromcart event, Emitter<EventState> emit) async {
    if (state is EventLoaded) {
      final currentState = state as EventLoaded;
      try {
        await _savedDs.unsaveEvent(event.Eventid, event.token);
      } catch (_) {}
      final updatedCart = List<Event>.from(currentState.cart)
        ..removeWhere((e) => e.id == event.Eventid);
      emit(EventLoaded(events: currentState.events, cart: updatedCart));
    }
  }

  Future<void> _onLoadSavedEvents(LoadSavedEvents event, Emitter<EventState> emit) async {
    try {
      final saved = await _savedDs.getSavedEvents(event.token);
      final events = state is EventLoaded ? (state as EventLoaded).events : <Event>[];
      emit(EventLoaded(events: events, cart: saved));
    } catch (_) {}
  }
}
